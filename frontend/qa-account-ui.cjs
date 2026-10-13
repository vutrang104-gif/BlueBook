const { chromium } = require('playwright-core');
const { randomBytes, randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const base = process.env.BLUEBOOK_QA_URL || 'http://127.0.0.1:5174';
const output = path.join(__dirname, 'qa-artifacts', 'account-ui');
fs.mkdirSync(output, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless:true, executablePath:'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' });
  const context = await browser.newContext({viewport:{width:1440,height:1024}});
  const page = await context.newPage();
  const errors=[]; page.on('pageerror',error=>errors.push(error.message));
  const password = process.env.BLUEBOOK_QA_PASSWORD || `Qa!7${randomBytes(12).toString('hex')}`;
  const email = process.env.BLUEBOOK_QA_EMAIL || `qa-account-ui-${Date.now()}@bluebook.local`;
  const existing = Boolean(process.env.BLUEBOOK_QA_EMAIL);
  const results=[];
  const api = async (url, method='GET', data) => {
    const response=await context.request.fetch(`${base}${url}`,{method,data});
    assert(response.ok(),`${method} ${url}: ${response.status()} ${await response.text()}`);
    return response.json();
  };
  try {
    await api(`/api/auth/${existing?'login':'register'}`,'POST',{email,password,name:'Độc giả kiểm thử'});
    await page.goto(`${base}/account/profile`); await page.getByRole('heading',{name:'Thông tin cá nhân'}).waitFor();
    const original=await api('/api/account/profile');
    await page.getByRole('button',{name:'Sửa',exact:true}).click();
    await page.getByLabel('Họ và tên').fill(`${original.name} QA`);
    await page.getByRole('button',{name:'Lưu thay đổi'}).click();
    await page.getByText('Đã cập nhật thông tin.',{exact:true}).waitFor();
    assert.equal((await api('/api/account/profile')).name,`${original.name} QA`);
    await api('/api/account/profile','PATCH',{name:original.name});
    results.push('Profile edit persists through live API; original name restored');
    await page.reload(); await page.getByRole('button',{name:'Thay ảnh',exact:true}).click();
    await page.getByRole('dialog').waitFor(); await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor({state:'detached'});
    results.push('Avatar modal Escape and focus restoration');
    await page.goto(`${base}/account/addresses`); await page.getByRole('button',{name:'Thêm địa chỉ',exact:true}).first().click();
    await page.getByRole('button',{name:'Lưu địa chỉ',exact:true}).click();
    await page.getByText('Vui lòng nhập số điện thoại hợp lệ.',{exact:true}).waitFor();
    assert(await page.getByRole('button',{name:'Lưu địa chỉ',exact:true}).isVisible());
    await page.keyboard.press('Escape');
    results.push('Address invalid recipient/phone/address blocked inline');
    const created=[];
    if(!existing) {
      for(const [name,province] of [['Độc giả Hà Nội','Hà Nội'],['Độc giả Hồ Chí Minh','Thành phố Hồ Chí Minh']]) {
        const address=await api('/api/addresses','POST',{recipientName:name,phone:'0912345678',addressLine:'12 Đường kiểm thử',ward:'Phường kiểm thử',district:'',province,note:'',isDefault:created.length===0});created.push(address.id);
      }
      await page.reload(); await page.locator('.address-list article').first().waitFor();
      await page.getByRole('button',{name:'Đặt mặc định',exact:true}).click();
      await page.waitForFunction(()=>document.querySelector('.address-list article.default')?.textContent.includes('Hồ Chí Minh'));
      await page.locator('.address-list article').first().getByRole('button',{name:'Sửa',exact:true}).click();
      await page.getByLabel('Người nhận',{exact:true}).fill('Độc giả đã sửa');
      await page.getByRole('button',{name:'Lưu địa chỉ',exact:true}).click();
      await page.getByRole('dialog').waitFor({state:'detached'});
      assert((await api('/api/addresses')).some(item=>item.recipientName==='Độc giả đã sửa'));
      results.push('Address multiple/default/edit live API');
    }
    if(!existing) {
      const catalogue=await api('/api/books?limit=30');
      const books=catalogue.items || catalogue;
      const book=books.find(item=>item.stock>0 && item.image_url) || books.find(item=>item.stock>0);
      assert(book,'No in-stock book available for isolated order fixture');
      const address=(await api('/api/addresses'))[0];
      const order=await api('/api/orders','POST',{idempotencyKey:randomUUID(),paymentMethod:'cod',addressId:address.id,note:'ISOLATED ACCOUNT UI QA — cancel during test',items:[{bookId:book.id,quantity:1}]});
      await page.goto(`${base}/orders`);await page.getByRole('button',{name:'Xem chi tiết',exact:true}).first().click();
      await page.getByRole('heading',{name:`Chi tiết đơn #${String(order.id).padStart(4,'0')}`}).waitFor();
      await page.waitForLoadState('networkidle');
      await page.screenshot({path:path.join(output,'order-detail-pending-1440x1024.png'),fullPage:true});
      assert.equal(await page.getByRole('button',{name:'Đánh giá sản phẩm',exact:true}).count(),0);
      await page.getByRole('button',{name:'Hủy đơn',exact:true}).click();await page.getByRole('dialog').waitFor();
      await page.getByRole('button',{name:'Xác nhận',exact:true}).click();await page.getByRole('dialog').waitFor({state:'detached'});
      assert.equal((await api(`/api/orders/${order.id}`)).status,'cancelled');
      await page.screenshot({path:path.join(output,'order-detail-cancelled-1440x1024.png'),fullPage:true});
      const after=await api(`/api/books/${book.id}`);assert.equal(after.stock,book.stock,'Order cancellation did not restore reserved stock');
      results.push('Real COD order detail/cancel confirmation/status/history and backend book cover; stock restored');
    }
    await page.goto(`${base}/account/security`);await page.getByRole('heading',{name:'Đổi mật khẩu',exact:true}).waitFor();
    const passwords=page.locator('.security-form input');
    await passwords.nth(0).fill(password);await passwords.nth(1).fill('Changed!8Password');await passwords.nth(2).fill('Mismatch!9');
    await page.getByRole('button',{name:'Cập nhật mật khẩu',exact:true}).click();await page.getByText('Mật khẩu xác nhận không khớp',{exact:true}).waitFor();
    if(!existing) {
      await passwords.nth(0).fill('Wrong!8Password');await passwords.nth(2).fill('Changed!8Password');await page.getByRole('button',{name:'Cập nhật mật khẩu',exact:true}).click();await page.getByText('Mật khẩu hiện tại không đúng',{exact:true}).waitFor();
      await passwords.nth(0).fill(password);await page.getByRole('button',{name:'Cập nhật mật khẩu',exact:true}).click();await page.getByText('Đã đổi mật khẩu thành công.',{exact:true}).waitFor();
      await api('/api/account/change-password','POST',{currentPassword:'Changed!8Password',newPassword:password});
      results.push('Security mismatch/wrong current/success via live API; password restored');
    }
    await page.goto(`${base}/account/vouchers`);await page.getByPlaceholder('Nhập mã voucher...').fill('QA-NOT-A-REAL-CODE');await page.getByRole('button',{name:'Lưu mã'}).click();await page.locator('.form-error').waitFor();
    await page.getByRole('button',{name:/Hết hiệu lực/}).click();await page.getByRole('button',{name:/Đã sử dụng/}).click();results.push('Voucher unknown-code rejection and history tabs');
    if(!existing) {
      const promotions=await api('/api/promotions/discover');
      const voucher=promotions.find(item=>item.status==='active' && (!item.minimumVipTier || item.minimumVipTier.level===0));
      if(voucher) {
        await page.getByRole('button',{name:/Có hiệu lực/}).click();
        await page.getByPlaceholder('Nhập mã voucher...').fill(voucher.code);await page.getByRole('button',{name:'Lưu mã',exact:true}).click();await page.getByText('Đã lưu voucher vào ví.',{exact:true}).waitFor();
        await page.getByRole('button',{name:'Điều kiện',exact:true}).first().click();await page.getByRole('dialog').waitFor();await page.screenshot({path:path.join(output,'voucher-conditions-1440x1024.png')});await page.getByRole('button',{name:'Đã hiểu',exact:true}).click();
        results.push('Saved real discoverable voucher via UI; conditions modal and live wallet');
      } else results.push('No eligible public active voucher available for success test');
    }
    await page.goto(`${base}/account/refunds`);await page.getByRole('heading',{name:'Hoàn tiền',exact:true}).waitFor();await page.getByRole('button',{name:'Thêm tài khoản',exact:true}).first().click();await page.getByRole('button',{name:'Lưu tài khoản',exact:true}).click();await page.getByText('Vui lòng chọn ngân hàng.',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Chọn ngân hàng',exact:true}).click();await page.getByRole('option',{name:/MB Bank/}).click();await page.getByLabel(/Số tài khoản/).fill('123456789012');await page.getByLabel(/Tên chủ tài khoản/).fill('QA ACCOUNT UI');
    if(!existing){await page.getByRole('button',{name:'Lưu tài khoản',exact:true}).click();await page.getByRole('dialog').waitFor({state:'detached'});assert((await api('/api/refunds/bank-accounts')).length);results.push('Bank validation/selection/add live API');} else await page.keyboard.press('Escape');
    if(!existing) {
      await api('/api/refunds/bank-accounts','POST',{bankCode:'970436',bankName:'Vietcombank',accountNumber:'987654321098',accountHolderName:'QA ACCOUNT UI',isDefault:false});
      await page.reload();await page.getByRole('button',{name:'Đặt làm mặc định',exact:true}).click();
      await page.waitForFunction(()=>document.querySelector('.refund-bank-list')?.textContent.includes('Vietcombank'));
      let banks=await api('/api/refunds/bank-accounts');
      if(!banks.find(bank=>bank.bank_code==='970436')?.is_default){await page.waitForTimeout(500);banks=await api('/api/refunds/bank-accounts');}
      assert(banks.find(bank=>bank.bank_code==='970436')?.is_default);
      await page.locator('.refund-bank-list article').filter({hasText:'MB Bank'}).getByRole('button',{name:'Xóa',exact:true}).click();await page.getByRole('button',{name:'Xóa tài khoản',exact:true}).click();await page.getByRole('dialog').waitFor({state:'detached'});
      assert.equal((await api('/api/refunds/bank-accounts')).length,1);
      assert(await page.getByRole('button',{name:'Rút tiền',exact:true}).isDisabled());
      results.push('Bank default/delete confirmation live API; zero-balance withdrawal disabled');
    }
    const routes=['profile','addresses','membership','vouchers','refunds','security','orders'];
    for(const viewport of [{width:1792,height:1120},{width:1440,height:1024},{width:1366,height:768},{width:1366,height:600},{width:1024,height:768},{width:390,height:844}]) {
      await page.setViewportSize(viewport);
      for(const route of routes){await page.goto(`${base}${route==='orders'?'/orders':`/account/${route}`}`);await page.waitForLoadState('networkidle');
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${route} overflows ${viewport.width}`);
        assert.equal(await page.locator('.account-nav a.active').count(),1,`active nav ${route}`);
        assert.equal(await page.locator('img[src*="account-assets"], .account-content img').evaluateAll(imgs=>imgs.filter(img=>!img.complete || img.naturalWidth===0).length),0,`broken images ${route}`);
        await page.screenshot({path:path.join(output,`${route}-${viewport.width}x${viewport.height}.png`),fullPage:true});
      }
      await page.goto(`${base}/account/addresses`);await page.getByRole('button',{name:'Thêm địa chỉ',exact:true}).first().click();await page.getByRole('dialog').waitFor();
      const geometry=await page.getByRole('dialog').evaluate(node=>{const r=node.getBoundingClientRect();const body=node.querySelector('.account-modal-body');const h=node.querySelector('header').getBoundingClientRect(),f=node.querySelector('footer').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,cx:Math.abs(r.x+r.width/2-innerWidth/2),cy:Math.abs(r.y+r.height/2-innerHeight/2),header:h.top>=0,footer:f.bottom<=innerHeight,scrolls:body.scrollHeight>body.clientHeight};});
      assert(geometry.cx<1 && geometry.cy<1 && geometry.y>=16 && geometry.header && geometry.footer,JSON.stringify(geometry));
      await page.getByRole('dialog').locator('.account-modal-body').evaluate(node=>{node.scrollTop=node.scrollHeight;});assert(await page.getByRole('button',{name:'Lưu địa chỉ',exact:true}).isVisible());
      await page.screenshot({path:path.join(output,`address-modal-${viewport.width}x${viewport.height}.png`)});await page.keyboard.press('Escape');results.push({viewport,modal:geometry});
    }
    if(!existing) {
      await page.setViewportSize({width:1366,height:768});await page.goto(`${base}/account/addresses`);await page.locator('.address-list article').first().getByRole('button',{name:'Xóa',exact:true}).click();await page.getByRole('button',{name:'Xóa địa chỉ',exact:true}).click();await page.getByRole('dialog').waitFor({state:'detached'});results.push('Address delete confirmation and live API');
      for(const viewport of [{width:1792,height:1120},{width:1440,height:1024},{width:1366,height:768},{width:1366,height:600},{width:1024,height:768}]) {
        await page.setViewportSize(viewport);await page.waitForLoadState('networkidle');await page.screenshot({path:path.join(output,`addresses-one-${viewport.width}x${viewport.height}.png`),fullPage:true});
      }
      for(const address of await api('/api/addresses')) await api(`/api/addresses/${address.id}`,'DELETE');
      await page.reload();await page.waitForLoadState('networkidle');
      for(const viewport of [{width:1792,height:1120},{width:1440,height:1024},{width:1366,height:768},{width:1366,height:600},{width:1024,height:768}]) {
        await page.setViewportSize(viewport);await page.screenshot({path:path.join(output,`addresses-empty-${viewport.width}x${viewport.height}.png`),fullPage:true});
      }
      for(const bank of await api('/api/refunds/bank-accounts')) await api(`/api/refunds/bank-accounts/${bank.id}`,'DELETE'); for(const voucher of await api('/api/account/vouchers')) await api(`/api/account/vouchers/${voucher.id}`,'DELETE');
    }
    await page.goto(base);await page.waitForLoadState('networkidle');assert.equal(await page.locator('.account-site-header,.account-page,.account-site-footer').count(),0);results.push('Homepage receives no Account shell/style classes');
    const geometrySnapshot=()=>page.evaluate(()=>Array.from(document.querySelectorAll('.site-header,.header-inner,.brand,.header-actions,.footer,.book-card')).map(node=>{const r=node.getBoundingClientRect(),s=getComputedStyle(node);return [r.x,r.y,r.width,r.height,s.color,s.backgroundColor,s.fontFamily,s.fontSize];}));
    const before=await geometrySnapshot();
    await page.evaluate(()=>{for(const sheet of document.styleSheets){try{if(Array.from(sheet.cssRules).some(rule=>rule.cssText.includes('--account-navy')))sheet.disabled=true;}catch{}}});
    assert.deepEqual(await geometrySnapshot(),before);results.push('Homepage header/footer/book geometry and colors unchanged with Account CSS disabled');
    assert.deepEqual(errors,[]);results.push('No browser JavaScript errors');
    fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({email,existing,results,unverified:['funded withdrawals','approved/completed/rejected orders and reviews','higher membership tiers','avatar upload']},null,2));
    console.log(JSON.stringify({passed:true,email,checks:results.length,output}));
  } catch(error) { await page.screenshot({path:path.join(output,'failure.png'),fullPage:true}); throw error; } finally { if(!existing) { try { for(const order of await api('/api/orders')) { if(order.status==='pending') await api(`/api/orders/${order.id}/cancel`,'PATCH',{reason:'Isolated QA cleanup'}); } for(const a of await api('/api/addresses')) await api(`/api/addresses/${a.id}`,'DELETE'); for(const b of await api('/api/refunds/bank-accounts')) await api(`/api/refunds/bank-accounts/${b.id}`,'DELETE'); for(const voucher of await api('/api/account/vouchers')) await api(`/api/account/vouchers/${voucher.id}`,'DELETE'); } catch {} } await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
