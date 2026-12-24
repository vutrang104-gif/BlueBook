const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { createHmac, randomBytes } = require('node:crypto');
const { once } = require('node:events');
const { mkdirSync, readFileSync } = require('node:fs');
const path = require('node:path');
const { Pool } = require('../backend/node_modules/pg');
const dotenv = require('../backend/node_modules/dotenv');
const { chromium } = require('../frontend/node_modules/playwright-core');
const bookFrames = require('./version-a-book-frames.json');

const root = path.resolve(__dirname, '..');
const output = path.join(root, '.tmp', 'version-a');
const config = dotenv.parse(readFileSync(path.join(root, 'backend', '.env')));
const url = new URL(process.env.TEST_DATABASE_URL || config.DATABASE_URL);
assert(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), 'QA requires PostgreSQL on localhost');
const schema = `bb_version_a_${randomBytes(8).toString('hex')}`;
const admin = new Pool({ connectionString: url.toString() });
url.searchParams.set('options', `-c search_path=${schema}`);
const db = new Pool({ connectionString: url.toString() });
const web = 'http://127.0.0.1:5182';
const api = 'http://127.0.0.1:3012/api';
const children = [];
const password = `Qa!${randomBytes(12).toString('hex')}`;
const viewports = [[1920, 1080], [1536, 864], [1440, 900], [1366, 768], [1280, 720], [1024, 768], [768, 1024], [390, 844], [360, 800]];
const smtpQa = process.env.BLUEBOOK_QA_SMTP === '1';
const payosWebhookQa = process.env.BLUEBOOK_QA_PAYOS_WEBHOOK === '1';
const designVisualQa = process.env.BLUEBOOK_QA_DESIGN_VISUALS === '1';
const artworkQa = process.env.BLUEBOOK_QA_ARTWORK === '1';
const payosQaChecksum = randomBytes(32).toString('hex');
let browser;
let schemaCreated = false;

function launch(cwd, args, env) {
  const child = spawn(process.execPath, args, { cwd, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const state = { child, log: '' };
  for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { state.log = (state.log + chunk).slice(-6000); });
  children.push(child);
  return state;
}

async function ready(url, state) {
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    if (state.child.exitCode !== null) throw new Error(state.log);
    if (await fetch(url, { signal: AbortSignal.timeout(2500) }).then(response => response.ok).catch(() => false)) return;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error(`Startup timed out for ${url}\n${state.log}`);
}

async function register(context, label) {
  const response = await context.request.post(`${api}/auth/register`, {
    data: { name: label, email: `${randomBytes(7).toString('hex')}@qa.local`, password },
  });
  assert.equal(response.status(), 201, await response.text());
  return response.json();
}

async function checkViewports(page, label, inspect) {
  const original = page.viewportSize();
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    const overflow = await page.evaluate(() => {
      if (document.documentElement.scrollWidth <= window.innerWidth) return [];
      const elements = [...document.querySelectorAll('body *')].filter(node => node.getBoundingClientRect().right > window.innerWidth)
        .slice(0, 8).map(node => node.getAttribute('class') || node.tagName);
      return elements.length ? elements : ['document'];
    });
    assert.equal(overflow.length, 0, `${label} overflow at ${width}×${height}: ${overflow.join(', ')}`);
    await inspect?.(width, height);
  }
  if (original) await page.setViewportSize(original);
}

async function captureGiftFrames() {
  const giftNames = ['rung-xanh', 'man-chin', 'bac-ha', 'mat-ong', 'hoa-dao', 'la-biec'];
  for (const streak of [3, 4]) {
    for (const [index, slug] of giftNames.entries()) {
      const giftContext = await browser.newContext({ viewport: { width: 1440, height: 752 } });
      const reader = await register(giftContext, `QA ${slug} ${streak}`);
      await db.query('INSERT INTO bluk_wallets(user_id) VALUES($1) ON CONFLICT DO NOTHING', [reader.id]);
      await db.query(`WITH checkins AS (
        INSERT INTO bluk_daily_checkins(user_id,attendance_date,reward_cycle_day,streak_after_claim,reward_amount,created_at)
        SELECT $1,(NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date-4+day,day,day,200,NOW()-((4-day)*INTERVAL '1 day') FROM generate_series(1,3) day RETURNING id,reward_cycle_day,created_at
      ) INSERT INTO bluk_ledger(user_id,type,amount,reason,checkin_id,created_at)
        SELECT $1,'CHECKIN_EARN',200,'Điểm danh ngày '||reward_cycle_day,id,created_at FROM checkins`, [reader.id]);
      await giftContext.route('**/api/**', async route => {
        const url = new URL(route.request().url());
        try { await route.fulfill({ response: await route.fetch({ url: `${api}${url.pathname.slice(4)}${url.search}` }) }); }
        catch { await route.abort().catch(() => undefined); }
      });
      const giftPage = await giftContext.newPage();
      await giftPage.goto(`${web}/rewards`);
      await giftPage.getByText('3 ngày liên tiếp', { exact: true }).waitFor();
      if (streak === 4) {
        await giftPage.getByRole('button', { name: /Nhận 300 Bluk/ }).click();
        await giftPage.getByText('4 ngày liên tiếp', { exact: true }).waitFor();
      }
      let releaseClaim;
      const gate = new Promise(resolve => { releaseClaim = resolve; });
      await giftPage.route('**/api/rewards/campaigns/*/claim', async route => {
        await gate;
        const url = new URL(route.request().url());
        await route.fulfill({ response: await route.fetch({ url: `${api}${url.pathname.slice(4)}${url.search}` }) });
      });
      try {
        await giftPage.getByRole('button', { name: new RegExp(`Mở hộp quà ${index + 1} ·`) }).click();
        const opening = giftPage.locator('.rewards-opening');
        await opening.waitFor();
        await opening.evaluate(element => element.getAnimations({ subtree: true }).forEach(animation => { animation.pause(); animation.currentTime = 0; }));
        await giftPage.screenshot({ path: path.join(output, `local-bluk-${slug}-${streak}-selected.png`) });
        await opening.evaluate(element => element.getAnimations({ subtree: true }).forEach(animation => { animation.currentTime = 750; }));
        await giftPage.screenshot({ path: path.join(output, `local-bluk-${slug}-${streak}-opening.png`) });
      } finally { releaseClaim(); }
      await giftPage.getByText('Đã cộng vào số dư Bluk', { exact: true }).waitFor();
      await giftPage.screenshot({ path: path.join(output, `local-bluk-${slug}-${streak}-receipt.png`), animations: 'disabled' });
      await giftPage.getByRole('button', { name: 'Xem số dư mới' }).click();
      await giftPage.reload();
      await giftPage.getByText('Đã cộng vào số dư của bạn', { exact: true }).waitFor();
      assert.equal(await giftPage.locator('.rewards-box').count(), 0);
      if (index === 0 && streak === 3) await giftPage.screenshot({ path: path.join(output, 'local-bluk-open-without-checkin.png') });
      await giftContext.close();
    }
  }
  console.log('PASS six gift artworks across three-day and four-day check-in states, 36 frames, actual rewards and reload.');
}

async function captureReleaseAndAuth(page, customer, guest, adminContext, shopper) {
  const featured = (await db.query("SELECT id FROM books WHERE title='Cây cam ngọt của tôi' ORDER BY id DESC LIMIT 1")).rows[0].id;
  await page.goto(web);
  await page.getByRole('button',{name:'Mở tài khoản'}).click();
  await page.screenshot({path:path.join(output,'local-account-menu.png')});
  await page.goto(`${web}/books?page=2`);
  await page.locator('.book-card').first().waitFor();
  await page.screenshot({path:path.join(output,'local-catalog-page-2.png')});
  await page.goto(`${web}/rewards?view=history`);
  await page.getByText('Chưa có giao dịch Bluk',{exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-bluk-history-empty.png')});
  await db.query('INSERT INTO bluk_wallets(user_id) VALUES($1) ON CONFLICT DO NOTHING',[shopper.id]);
  await db.query("INSERT INTO bluk_ledger(user_id,type,amount,reason) SELECT $1,'ADJUSTMENT',100,'QA lịch sử ' || n FROM generate_series(1,22) n",[shopper.id]);
  await page.reload();
  await page.getByRole('button',{name:'Xem thêm'}).waitFor();
  assert.equal(await page.locator('.rewards-history-list li').count(),20);
  await page.screenshot({path:path.join(output,'local-bluk-history-pagination.png')});
  await page.getByRole('button',{name:'Xem thêm'}).click();
  await page.getByText('QA lịch sử 1',{exact:true}).waitFor();
  assert.equal(await page.locator('.rewards-history-list li').count(),22);
  await checkViewports(page,'Bluk history');
  await db.query("INSERT INTO bluk_ledger(user_id,type,amount,reason) VALUES($1,'ADJUSTMENT',-2200,'QA reset balance')",[shopper.id]);
  const schedule = await adminContext.request.patch(`${api}/admin/books/${featured}/release-schedule`, {
    data: { releaseStatus:'scheduled',releaseAt:new Date(Date.now()+5*86400000).toISOString() }
  });
  assert.equal(schedule.status(),200);
  await page.goto(`${web}/books?category=van-hoc`);
  const card = page.locator('.book-card').filter({hasText:'Cây cam ngọt của tôi'});
  await card.getByRole('button',{name:/Nhắc tôi/}).waitFor();
  await page.screenshot({path:path.join(output,'local-catalog-upcoming.png')});
  await checkViewports(page,'Upcoming catalogue');
  const quickSize = await page.locator('.version-a-catalog .quick-book-trigger').first().boundingBox();
  assert(quickSize && quickSize.width >= 100 && quickSize.height >= 38);
  await page.goto(`${web}/books/${featured}`);
  await page.getByRole('button',{name:'Nhắc tôi khi mở bán',exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-book-upcoming.png')});
  await page.getByRole('button',{name:'Nhắc tôi khi mở bán',exact:true}).click();
  await page.getByRole('button',{name:'Hủy nhắc lịch',exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-book-reminder-saved.png')});
  assert.equal((await (await customer.request.get(`${api}/books/${featured}/release-reminder`)).json()).subscribed,true);
  await page.goto(web);
  const hero=page.locator('.release-reminder-hero');
  await hero.getByRole('button',{name:'Đã đăng ký nhận tin'}).waitFor();
  await page.screenshot({path:path.join(output,'local-home-reminder-saved.png')});
  await hero.getByRole('button',{name:'Đã đăng ký nhận tin'}).click();
  await hero.getByRole('button',{name:/Nhắc tôi/}).waitFor();
  await page.locator('.home-editorial-book-list .book-card').filter({hasText:'Cây cam ngọt của tôi'}).first().getByRole('button',{name:/Nhắc tôi/}).waitFor();
  await page.screenshot({path:path.join(output,'local-home-reminder.png')});
  assert.equal((await (await customer.request.get(`${api}/books/${featured}/release-reminder`)).json()).subscribed,false);
  await db.query("UPDATE books SET release_at=NOW()-INTERVAL '1 second' WHERE id=$1",[featured]);
  await page.goto(`${web}/books/${featured}`);
  await page.getByRole('button',{name:/Thêm vào giỏ/}).waitFor();
  await page.screenshot({path:path.join(output,'local-book-release-sale.png')});
  await page.getByRole('button',{name:/Thêm vào giỏ/}).first().click();
  await customer.request.post(`${api}/addresses`,{data:{recipientName:'Bạn đọc QA',phone:'0901111111',addressLine:'24 Đường Kiểm Thử',isDefault:true}});
  await page.goto(`${web}/checkout?books=${featured}`);
  const bluk=page.getByRole('switch',{name:'Sử dụng Bluk'});
  await bluk.waitFor();
  await page.getByText('Số dư: 0 Bluk',{exact:true}).waitFor();
  assert(await bluk.isDisabled());
  await page.screenshot({path:path.join(output,'local-checkout-bluk-zero.png')});
  await customer.request.post(`${api}/addresses`,{data:{recipientName:'Bạn đọc Hải Phòng',phone:'0902222222',addressLine:'24 Lạch Tray, Hải Phòng',isDefault:false}});
  await page.reload();
  await page.getByRole('button',{name:/Thay đổi/}).click();
  const addressPicker=page.getByRole('dialog',{name:'Chọn địa chỉ nhận hàng'});
  await addressPicker.waitFor();
  await page.screenshot({path:path.join(output,'local-checkout-address-0.png')});
  await addressPicker.getByRole('radio',{name:/Bạn đọc Hải Phòng/}).check();
  await page.screenshot({path:path.join(output,'local-checkout-address-1.png')});
  await addressPicker.getByRole('button',{name:'Chọn địa chỉ',exact:true}).click();
  await page.getByText('Bạn đọc Hải Phòng',{exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-checkout-address-hai-phong.png'),fullPage:true});
  await page.getByRole('radio',{name:/Thanh toán online qua QR/}).check();
  await page.screenshot({path:path.join(output,'local-checkout-payos-hai-phong.png'),fullPage:true});
  await page.getByRole('button',{name:/Chọn mã|Chọn voucher/}).click();
  await page.getByRole('dialog',{name:'Chọn voucher'}).waitFor();
  await page.screenshot({path:path.join(output,'local-checkout-payos-voucher.png')});
  await page.keyboard.press('Escape');
  await db.query('INSERT INTO bluk_wallets(user_id) VALUES($1) ON CONFLICT DO NOTHING',[shopper.id]);
  await db.query("INSERT INTO bluk_ledger(user_id,type,amount,reason) VALUES($1,'ADJUSTMENT',1000000,'QA reserve fixture')",[shopper.id]);
  await page.reload(); await bluk.waitFor();
  await page.waitForFunction(()=>!document.querySelector('[role="switch"][aria-label="Sử dụng Bluk"]')?.disabled);
  await page.screenshot({path:path.join(output,'local-checkout-bluk-off.png')});
  await bluk.click();
  await page.getByRole('heading',{name:'Thanh toán bằng Bluk'}).waitFor();
  await page.screenshot({path:path.join(output,'local-checkout-bluk-full.png')});
  await page.goto(`${web}/orders`);
  await page.getByText(/chưa có đơn/i).first().waitFor();
  await page.screenshot({path:path.join(output,'local-orders-empty.png')});
  await page.goto(`${web}/account/vouchers`);
  await page.getByText('Bạn chưa lưu voucher nào còn hiệu lực.',{exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-voucher-empty.png')});
  await page.getByLabel('Mã voucher').fill('VERSIONA_INVALID_QA');
  await page.getByRole('button',{name:'Lưu mã',exact:true}).click();
  await page.getByRole('alert').waitFor();
  await page.screenshot({path:path.join(output,'local-voucher-invalid.png')});
  const offers = (await db.query(`INSERT INTO promotions(code,name,description,discount_type,discount_value,minimum_order_amount,scope,start_at,end_at,is_active)
    VALUES ('BLUEBOOK10','Cuối tuần đọc sách','Ưu đãi cho bạn đọc','percentage',10,10000,'order',NOW()-INTERVAL '1 day',NOW()+INTERVAL '1 day',TRUE),
    ('WELCOME30','Quà cho bạn mới','Ưu đãi cho đơn đủ điều kiện','fixed',30000,10000,'order',NOW()-INTERVAL '1 day',NOW()+INTERVAL '1 day',TRUE) RETURNING id`)).rows;
  for (const code of ['BLUEBOOK10','WELCOME30']) {
    await page.getByLabel('Mã voucher').fill(code);
    await page.getByRole('button',{name:'Lưu mã',exact:true}).click();
    await page.locator('.version-a-wallet-ticket').filter({hasText:code}).waitFor();
  }
  await page.goto(`${web}/account/vouchers?voucher=${offers[0].id}`);
  await page.getByText('Mã ưu đãi',{exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-voucher-member.png')});
  await page.goto(`${web}/account/vouchers`);
  await page.getByRole('button',{name:'Bỏ BLUEBOOK10 khỏi ví'}).click();
  await page.locator('.version-a-wallet-ticket').filter({hasText:'BLUEBOOK10'}).waitFor({state:'hidden'});
  await page.screenshot({path:path.join(output,'local-voucher-wallet-removed-bluebook.png')});
  await page.getByLabel('Mã voucher').fill('BLUEBOOK10');
  await page.getByRole('button',{name:'Lưu mã',exact:true}).click();
  await page.locator('.version-a-wallet-ticket').filter({hasText:'BLUEBOOK10'}).waitFor();
  await page.getByRole('button',{name:'Bỏ WELCOME30 khỏi ví'}).click();
  await page.locator('.version-a-wallet-ticket').filter({hasText:'WELCOME30'}).waitFor({state:'hidden'});
  await page.screenshot({path:path.join(output,'local-voucher-wallet-removed-welcome.png')});
  await page.getByRole('button',{name:'Bỏ BLUEBOOK10 khỏi ví'}).click();
  await page.getByText('Bạn chưa lưu voucher nào còn hiệu lực.',{exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-voucher-wallet-unlinked.png')});
  await page.goto(`${web}/account/profile?edit=1`);
  await page.getByRole('button',{name:'Thay ảnh đại diện'}).click();
  await page.getByRole('heading',{name:'Thay ảnh đại diện'}).waitFor();
  await page.screenshot({path:path.join(output,'local-profile-avatar.png')});
  await page.getByRole('button',{name:'Hủy',exact:true}).click();
  await page.goto(`${web}/account/security`);
  await page.getByLabel('Mật khẩu hiện tại',{exact:true}).fill(password);
  await page.getByLabel('Mật khẩu mới',{exact:true}).fill('VersionA!Updated1');
  await page.getByLabel('Xác nhận mật khẩu',{exact:true}).fill('VersionA!Updated1');
  await page.getByRole('button',{name:'Đổi mật khẩu',exact:true}).click();
  await page.getByText('Đã đổi mật khẩu thành công.',{exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-password-changed.png')});
  await page.goto(`${web}/account/refunds?view=banks`);
  await page.getByRole('button',{name:'Thêm tài khoản',exact:true}).click();
  const bank = page.getByRole('region',{name:'Thông tin ngân hàng'});
  await bank.waitFor();
  await page.screenshot({path:path.join(output,'local-bank-add.png')});
  await bank.getByLabel('Ngân hàng',{exact:true}).selectOption('970436');
  await bank.getByLabel('Số tài khoản').fill('123456789');
  await bank.getByLabel('Tên chủ tài khoản').fill('TAI KHOAN QA');
  await bank.getByRole('button',{name:'Thêm tài khoản'}).click();
  await page.getByText(/TAI KHOAN QA/).first().waitFor();
  await page.getByRole('button',{name:'Xóa',exact:true}).click();
  const deletion=page.getByRole('dialog',{name:'Xóa tài khoản ngân hàng'});
  await deletion.waitFor();
  await page.screenshot({path:path.join(output,'local-bank-delete-dialog.png')});
  await deletion.getByRole('button',{name:'Xóa tài khoản',exact:true}).click();
  await page.getByText('Chưa có tài khoản ngân hàng.',{exact:true}).waitFor();

  await page.goto(`${web}/checkout?books=${featured}`);
  await page.getByRole('button',{name:/Thay đổi/}).click();
  await addressPicker.getByRole('radio',{name:/Bạn đọc Hải Phòng/}).check();
  await addressPicker.getByRole('button',{name:'Chọn địa chỉ',exact:true}).click();
  await page.getByRole('button',{name:'Xác nhận đặt hàng',exact:true}).click();
  await page.waitForURL('**/order/success?orderId=*');
  const placedOrderId=new URL(page.url()).searchParams.get('orderId');
  await page.getByText('Bạn đọc Hải Phòng',{exact:false}).first().waitFor();
  await page.screenshot({path:path.join(output,'local-receipt-cod-hai-phong.png'),fullPage:true});
  await page.goto(`${web}/orders?orderId=${placedOrderId}`);
  await page.getByRole('button',{name:'Hủy đơn',exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-order-no-bluk.png')});
  await page.getByRole('button',{name:'Hủy đơn',exact:true}).click();
  const cancelDialog=page.getByRole('dialog',{name:/Hủy đơn/});
  await cancelDialog.waitFor();
  await page.screenshot({path:path.join(output,'local-order-cancel-dialog.png')});
  await cancelDialog.getByRole('button',{name:'Xác nhận',exact:true}).click();
  await page.getByRole('heading',{name:'Đã hủy đơn'}).waitFor();
  await page.screenshot({path:path.join(output,'local-order-cancelled-legacy.png')});
  await page.goto(`${web}/orders`);
  await page.getByRole('button',{name:'Không thành công',exact:true}).click();
  await page.locator('.version-a-order-item').first().waitFor();
  await page.screenshot({path:path.join(output,'local-orders-failed.png')});
  await page.goto(`${web}/books/${featured}`);
  await page.getByRole('button',{name:/Thêm vào giỏ/}).first().click();
  await page.goto(`${web}/checkout?books=${featured}`);
  await page.getByRole('button',{name:'Xác nhận đặt hàng',exact:true}).click();
  await page.waitForURL('**/order/success?orderId=*');
  const completedOrderId=new URL(page.url()).searchParams.get('orderId');
  await page.goto(`${web}/orders`);
  await page.getByRole('button',{name:'Đang xử lý',exact:true}).click();
  await page.locator('.version-a-order-item').first().waitFor();
  await page.screenshot({path:path.join(output,'local-orders-processing.png')});
  assert.equal((await adminContext.request.patch(`${api}/admin/orders/${completedOrderId}`,{data:{status:'approved'}})).status(),200);
  await page.goto(`${web}/orders?orderId=${completedOrderId}`);
  await page.getByRole('button',{name:'Yêu cầu hủy',exact:true}).click();
  await page.getByRole('heading',{name:'Yêu cầu hủy đơn'}).waitFor();
  await page.screenshot({path:path.join(output,'local-order-cancel-request.png')});
  await page.getByRole('button',{name:'Giữ đơn hàng'}).click();
  assert.equal((await adminContext.request.patch(`${api}/admin/orders/${completedOrderId}`,{data:{status:'completed'}})).status(),200);
  await page.goto(`${web}/orders`);
  await page.getByRole('button',{name:'Hoàn tất',exact:true}).click();
  await page.locator('.version-a-order-item').first().waitFor();
  await page.screenshot({path:path.join(output,'local-orders-completed.png')});
  await page.goto(`${web}/orders?orderId=${completedOrderId}`);
  await page.getByRole('button',{name:'Đánh giá sách',exact:true}).click();
  await page.getByRole('radio',{name:'5 sao',exact:true}).click();
  await page.getByLabel('Nhận xét (không bắt buộc)').fill('Một cuốn sách đáng đọc.');
  await page.screenshot({path:path.join(output,'local-review-draft.png')});
  await page.getByRole('button',{name:'Gửi đánh giá'}).click();
  await page.getByText('Đã lưu đánh giá.',{exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-review-sent.png')});
  await page.goto(`${web}/orders?orderId=${completedOrderId}`);
  await page.getByRole('button',{name:'Đánh giá sách',exact:true}).click();
  await page.getByRole('button',{name:'Sửa đánh giá',exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-review-submitted.png')});
  await page.goto(`${web}/books/${featured}`);
  await page.getByRole('button',{name:/Thêm vào giỏ/}).first().click();
  await page.goto(`${web}/checkout?books=${featured}`);
  await page.getByRole('switch',{name:'Sử dụng Bluk'}).click();
  await page.getByRole('heading',{name:'Thanh toán bằng Bluk'}).waitFor();
  await page.getByRole('button',{name:'Xác nhận đặt hàng',exact:true}).click();
  await page.waitForURL('**/order/success?orderId=*');
  const blukOrderId=new URL(page.url()).searchParams.get('orderId');
  await page.goto(`${web}/orders?orderId=${blukOrderId}`);
  await page.getByRole('heading',{name:`Đơn #${blukOrderId}`,exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-order-bluk-full.png')});

  const guestPage=await guest.newPage();
  await guestPage.setViewportSize({width:1440,height:900});
  await guestPage.goto(web);
  await guestPage.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  const login=guestPage.getByRole('dialog',{name:'Đăng nhập',exact:true});
  await login.getByLabel('Email').fill('qa-reader@example.test');
  await login.getByLabel('Mật khẩu',{exact:true}).fill('WrongPass!1');
  await guestPage.screenshot({path:path.join(output,'local-auth-login-filled.png')});
  await login.getByRole('button',{name:'Hiện mật khẩu'}).click();
  await guestPage.screenshot({path:path.join(output,'local-auth-login-visible.png')});
  await login.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  await login.getByRole('alert').waitFor();
  await guestPage.screenshot({path:path.join(output,'local-auth-login-error.png')});
  await login.getByRole('button',{name:'Đăng ký'}).click();
  const registration=guestPage.getByRole('dialog',{name:'Đăng ký'});
  await registration.getByLabel('Họ và tên').fill('Bạn đọc thử');
  await registration.getByLabel('Mật khẩu',{exact:true}).fill('NewPassword!1');
  await registration.getByLabel('Xác nhận mật khẩu').fill('Different!2');
  await guestPage.screenshot({path:path.join(output,'local-auth-register-filled.png')});
  await registration.getByRole('button',{name:'Hiện mật khẩu'}).click();
  await guestPage.screenshot({path:path.join(output,'local-auth-register-visible.png')});
  await registration.getByRole('button',{name:'Đăng ký',exact:true}).click();
  await registration.getByRole('alert').waitFor();
  await guestPage.screenshot({path:path.join(output,'local-auth-register-error.png')});
  await registration.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  await login.getByRole('button',{name:'Quên mật khẩu?'}).click();
  const reset=guestPage.getByRole('dialog',{name:'Quên mật khẩu?'});
  await reset.getByLabel('Email').fill('qa-reader@example.test');
  await guestPage.screenshot({path:path.join(output,'local-auth-reset-filled.png')});
  await reset.getByRole('button',{name:'Gửi hướng dẫn'}).click();
  await reset.getByRole('alert').waitFor();
  await guestPage.screenshot({path:path.join(output,'local-auth-reset-unavailable.png')});
  await guestPage.keyboard.press('Escape');
  await guestPage.goto(`${web}/orders`);
  await guestPage.getByRole('heading',{name:'Đăng nhập để tiếp tục'}).waitFor();
  await guestPage.locator('.version-a-unavailable-art img').last().waitFor();
  await guestPage.waitForFunction(()=>Array.from(document.querySelectorAll('.version-a-unavailable-art img')).every(image=>image.complete && image.naturalWidth>0));
  await guestPage.screenshot({path:path.join(output,'local-auth-required.png')});
  await checkViewports(guestPage,'Authentication required');
  await guestPage.goto(`${web}/books/2147483647`);
  await guestPage.getByRole('heading',{name:'Sách hiện không khả dụng'}).waitFor();
  await guestPage.waitForFunction(()=>Array.from(document.querySelectorAll('.version-a-unavailable-art img')).length===2 && Array.from(document.querySelectorAll('.version-a-unavailable-art img')).every(image=>image.complete && image.naturalWidth>0));
  await guestPage.screenshot({path:path.join(output,'local-book-unavailable.png')});
  await guestPage.close();
  console.log('PASS release reminder catalog, detail and hero, actual subscription/cancellation, released book, checkout Bluk variants and authentication states.');
}

async function captureFinanceStates(page, customer, adminContext, shopper) {
  const book=(await db.query("SELECT id,title,price FROM books WHERE title='Cây cam ngọt của tôi' ORDER BY id DESC LIMIT 1")).rows[0];
  await customer.request.post(`${api}/addresses`,{data:{recipientName:'Bạn đọc Hải Phòng',phone:'0902222222',addressLine:'24 Lạch Tray, Hải Phòng',isDefault:true}});
  const promotion=(await db.query(`INSERT INTO promotions(code,name,description,discount_type,discount_value,minimum_order_amount,scope,start_at,end_at,is_active)
    VALUES('QA30','Cuối tuần đọc sách','Ưu đãi QA', 'fixed',30000,10000,'order',NOW()-INTERVAL '1 day',NOW()+INTERVAL '1 day',TRUE) RETURNING id`)).rows[0];
  await db.query('INSERT INTO user_vouchers(user_id,promotion_id) VALUES($1,$2)',[shopper.id,promotion.id]);
  await page.goto(`${web}/books/${book.id}`);
  await page.getByRole('button',{name:/Thêm vào giỏ/}).first().click();
  await page.goto(`${web}/checkout?books=${book.id}`);
  await page.getByRole('radio',{name:/Thanh toán online qua QR/}).check();
  await page.getByRole('button',{name:/Chọn mã|Chọn voucher/}).click();
  const picker=page.getByRole('dialog',{name:'Chọn voucher'});
  await picker.getByRole('radio',{name:/QA30/}).waitFor();
  await page.screenshot({path:path.join(output,'local-checkout-payos-voucher.png')});
  await picker.getByRole('radio',{name:/QA30/}).check();
  await picker.getByRole('button',{name:'Áp dụng voucher'}).click();
  await picker.waitFor({state:'hidden'});
  await page.getByRole('radio',{name:/Thanh toán khi nhận hàng/}).check();
  await page.getByRole('button',{name:'Xác nhận đặt hàng',exact:true}).click();
  await page.waitForURL('**/order/success?orderId=*');
  await page.locator('.commerce-receipt-card').getByText(/QA30/).waitFor();
  await page.screenshot({path:path.join(output,'local-receipt-cod-discount-hai-phong.png'),fullPage:true});

  // Paid orders are isolated PostgreSQL fixtures. Cancellation, wallet credit and history use real APIs.
  const price=Number(book.price), discount=30000, paid=price-discount;
  for (let index=0;index<3;index++) {
    const orderId=(await db.query(`INSERT INTO orders(user_id,customer_name,phone,address,note,total,gross_subtotal,total_discount,promotion_discount_amount,vip_discount_amount,status,payment_method,payment_deadline_at,shipping_recipient_name,shipping_phone,shipping_address_line)
      VALUES($1,'Bạn đọc Hải Phòng','0902222222','24 Lạch Tray, Hải Phòng','',$2,$3,$4,$4,0,'approved','payos',NOW()+INTERVAL '1 hour','Bạn đọc Hải Phòng','0902222222','24 Lạch Tray, Hải Phòng') RETURNING id`,[shopper.id,paid,price,discount])).rows[0].id;
    await db.query(`INSERT INTO order_items(order_id,book_id,title,price,quantity,gross_line_total,discount_amount,net_line_total,promotion_discount_amount,vip_discount_amount)
      VALUES($1,$2,$3,$4,1,$4,$5,$6,$5,0)`,[orderId,book.id,book.title,price,discount,paid]);
    await db.query(`INSERT INTO order_promotions(order_id,promotion_id,code_snapshot,name_snapshot,discount_type_snapshot,discount_value_snapshot,minimum_order_amount_snapshot,scope_snapshot,eligible_amount,discount_amount)
      VALUES($1,$2,'QA30','Cuối tuần đọc sách','fixed',$3,10000,'order',$4,$3)`,[orderId,promotion.id,discount,price]);
    await db.query(`INSERT INTO payments(order_id,provider,method,amount,status,provider_order_code,expires_at,paid_at)
      VALUES($1,'payos','payos',$2,'paid',nextval('payment_order_code_seq'),NOW()+INTERVAL '1 hour',NOW())`,[orderId,paid]);
    if (index===0) {
      await page.goto(`${web}/payment/return?orderId=${orderId}`);
      await page.getByRole('heading',{name:'Thanh toán thành công'}).waitFor();
      await page.locator('.commerce-receipt-card').getByText(/QA30/).waitFor();
      await page.screenshot({path:path.join(output,'local-receipt-payos-discount-hai-phong.png'),fullPage:true});
      await page.screenshot({path:path.join(output,'local-checkout-cod-no-bluk.png')});
    }
    const requested=await customer.request.post(`${api}/orders/${orderId}/cancellation-requests`,{data:{reason:'QA kiểm thử hoàn tiền nội bộ'}});
    assert.equal(requested.status(),201,await requested.text());
    const cancellation=await requested.json();
    const approved=await adminContext.request.patch(`${api}/admin/cancellation-requests/${cancellation.id}`,{data:{approve:true,note:'QA'}});
    assert.equal(approved.status(),200,await approved.text());
  }
  const wallet=await (await customer.request.get(`${api}/refunds`)).json();
  assert.equal(wallet.available_balance,paid*3);
  await page.goto(`${web}/account/refunds?tab=history`);
  await page.getByText('1–2 trong 3 giao dịch',{exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-refund-history.png')});
  await page.getByRole('link',{name:'Sau',exact:true}).click();
  await page.getByText('3–3 trong 3 giao dịch',{exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-refund-older.png')});
  console.log('PASS actual COD voucher checkout, paid QA receipt, three cancellation credits and refund history paging.');
}

async function captureArtworkContinuity(page, customer, adminContext, shopper) {
  await page.goto(`${web}/orders`);
  await page.getByText('Bạn chưa có đơn hàng nào.',{exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-orders-empty.png')});
  await checkViewports(page,'Empty orders');
  await page.goto(`${web}/bestselling`);
  await page.getByRole('heading',{name:'Chưa có sách bán chạy'}).waitFor();
  await page.locator('.store-ranking-empty .book-card').first().waitFor();
  assert.equal(await page.locator('.store-editorial-tile-art[data-rank]').count(),0);
  const orange = (await db.query("UPDATE books SET image_url='/qa-missing-cover.png' WHERE title='Cây cam ngọt của tôi' RETURNING id")).rows[0].id;
  await page.route('**/qa-missing-cover.png', route=>route.fulfill({status:404,body:''}));
  await page.goto(`${web}/books/${orange}`);
  await page.locator('.version-a-book-art img[src$="orange-book.png"]').waitFor();
  await page.goto(`${web}/books?q=${encodeURIComponent('Cây cam ngọt của tôi')}`);
  await page.locator('.book-card img[src$="orange-book.png"]').waitFor();
  await db.query('UPDATE books SET image_url=NULL WHERE id=$1',[orange]);
  await page.unroute('**/qa-missing-cover.png');
  const midnight = (await db.query(`INSERT INTO books(title,author,price,stock,category_id)
    SELECT 'Thư viện nửa đêm','Matt Haig',129000,10,id FROM categories WHERE slug='van-hoc' RETURNING id`)).rows[0].id;
  await page.goto(web);
  await page.getByRole('button',{name:'Tìm sách, tác giả hoặc chủ đề'}).click();
  await page.getByRole('searchbox',{name:'Từ khóa tìm sách'}).fill('Cây cam ngọt của tôi');
  await page.locator('.store-search-cover img[src$="orange-book.png"]').waitFor();
  await page.screenshot({path:path.join(output,'local-search-overlay.png')});
  await page.keyboard.press('Escape');
  for(const [id,cover] of [[orange,'orange-book.png'],[midnight,'midnight-book.png']]) {
    await page.goto(`${web}/books/${id}`);
    await page.locator(`.version-a-book-art img[src$="${cover}"]`).waitFor();
    await page.getByRole('button',{name:/Thêm vào giỏ/}).first().click();
  }
  await page.goto(`${web}/cart`);
  await page.locator('.commerce-cart-cover img[src$="orange-book.png"]').waitFor();
  await page.locator('.commerce-cart-cover img[src$="midnight-book.png"]').waitFor();
  await page.screenshot({path:path.join(output,'local-cart.png')});
  await checkViewports(page,'Cart artwork');
  await customer.request.post(`${api}/addresses`,{data:{recipientName:'Bạn đọc Hải Phòng',phone:'0902222222',addressLine:'24 Lạch Tray, Hải Phòng',isDefault:true}});
  await page.getByRole('button',{name:/Tiến hành đặt hàng/}).click();
  await page.locator('.checkout-thumb img[src$="orange-book.png"]').waitFor();
  await page.locator('.checkout-thumb img[src$="midnight-book.png"]').waitFor();
  await page.screenshot({path:path.join(output,'local-checkout.png')});
  await page.getByRole('button',{name:'Xác nhận đặt hàng',exact:true}).click();
  await page.waitForURL('**/order/success?orderId=*');
  const orderId = new URL(page.url()).searchParams.get('orderId');
  await page.locator('.commerce-receipt-card img[src$="midnight-book.png"]').waitFor();
  await page.locator('.commerce-receipt-card img[src$="orange-book.png"]').waitFor();
  await page.screenshot({path:path.join(output,'local-order-success.png')});
  await page.goto(`${web}/orders?orderId=${orderId}`);
  await page.locator('.version-a-order-lines img[src$="midnight-book.png"]').waitFor();
  await page.goto(`${web}/orders`);
  await page.locator('.version-a-order-covers img[src$="orange-book.png"]').waitFor();

  // Known titles only, with missing catalog images, exercise the same approved artwork fallback.
  const rankedTitles = ['Cây cam ngọt của tôi','Thay đổi tí hon, hiệu quả bất ngờ','Tâm lý học về tiền','Tư duy nhanh và chậm','Tuổi trẻ đáng giá bao nhiêu'];
  const rankedPrices = [108000,189000,159000,199000,109000];
  const sales = [];
  for (const [index,title] of rankedTitles.entries()) {
    const frame=bookFrames.find(item=>item.title===title);
    const id = title===rankedTitles[0] ? orange : (await db.query(`INSERT INTO books(title,author,price,stock,category_id)
      SELECT $1,$2,$3,10,id FROM categories WHERE slug='van-hoc' RETURNING id`,[title,frame.author,rankedPrices[index]])).rows[0].id;
    sales.push({id,title,price:rankedPrices[index],quantity:5-index});
  }
  const total=sales.reduce((sum,item)=>sum+item.price*item.quantity,0);
  const fixture=(await db.query(`INSERT INTO orders(user_id,customer_name,phone,address,note,total,gross_subtotal,total_discount,promotion_discount_amount,vip_discount_amount,status,payment_method)
    VALUES($1,'Bạn đọc QA','0902222222','Địa chỉ QA','',$2,$2,0,0,0,'completed','cod') RETURNING id`,[shopper.id,total])).rows[0].id;
  for (const item of sales) await db.query(`INSERT INTO order_items(order_id,book_id,title,price,quantity,gross_line_total,discount_amount,net_line_total,promotion_discount_amount,vip_discount_amount)
    VALUES($1,$2,$3,$4,$5,$6,0,$6,0,0)`,[fixture,item.id,item.title,item.price,item.quantity,item.price*item.quantity]);
  await page.goto(`${web}/bestselling`);
  await page.locator('.store-editorial-tile-art[data-rank="5"] img.store-editorial-cover').waitFor();
  assert.equal(await page.locator('.store-editorial-tile-art img.store-editorial-cover').count(),5);
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:path.join(output,'local-bestselling.png')});
  await checkViewports(page,'Bestselling artwork');
  const firstTicket = page.locator('.store-editorial-tile-art[data-rank="1"]');
  const normalBounds = await firstTicket.boundingBox();
  await firstTicket.hover();
  await page.waitForTimeout(250);
  assert.deepEqual(await firstTicket.boundingBox(),normalBounds);
  await firstTicket.screenshot({path:path.join(output,'local-bestselling-hover.png')});
  await page.goto(`${web}/combos?set=nhung-dieu-nho`);
  await page.getByText('Chưa có trong danh mục Bluebook.',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:/Thêm bộ sách vào giỏ/}).count(),0);
  await page.screenshot({path:path.join(output,'local-combo-incomplete.png')});
  const legacy=(await db.query("INSERT INTO categories(name,slug) VALUES('Kinh doanh','kinh-doanh') RETURNING id")).rows[0].id;
  await db.query(`INSERT INTO books(title,author,price,stock,category_id) VALUES('Quản trị QA','Tác giả QA',80000,5,$1)`,[legacy]);
  const migration=require('../backend/dist/database/migrations').migrations.find(item=>item.id==='version_a_legacy_category_parents');
  await db.query(migration.sql);
  const group=await (await customer.request.get(`${api}/books?category=kinh-te-kinh-doanh`)).json();
  assert(group.items.some(item=>item.title==='Quản trị QA'));
  await page.goto(`${web}/category/kinh-te-kinh-doanh`);
  await page.getByRole('link',{name:'Quản trị QA',exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-category-real-fallback.png')});
  console.log('PASS artwork fallback across search, cart, checkout, real COD receipt, order list/detail and ranking.');
}

async function captureSmtpFlow(guest, customer, shopper) {
  const page=await guest.newPage();
  await page.setViewportSize({width:1440,height:900});
  await page.goto(web);
  await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  await page.getByRole('button',{name:'Quên mật khẩu?'}).click();
  const reset=page.getByRole('dialog',{name:'Quên mật khẩu?'});
  await reset.getByLabel('Email').fill(shopper.email);
  await reset.getByRole('button',{name:'Gửi hướng dẫn'}).click();
  await page.getByRole('dialog',{name:'Kiểm tra hộp thư'}).waitFor();
  const message=JSON.parse(readFileSync(path.join(output,'smtp-qa-message.json'),'utf8'));
  assert.deepEqual(message.recipients,[shopper.email]);
  assert.equal(message.tls,true);
  const resetLink=message.body.match(/http:\/\/127\.0\.0\.1:5182\/reset-password#token=[A-Za-z0-9_-]{43}/)?.[0];
  assert(resetLink,'SMTP message lacks the local reset link');
  await page.screenshot({path:path.join(output,'local-auth-reset-sent.png')});
  await page.goto(resetLink);
  await page.getByRole('heading',{name:'Đặt lại mật khẩu',exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-auth-reset-password.png')});
  const newPassword=`NewQa!${randomBytes(12).toString('hex')}`;
  await page.getByLabel('Mật khẩu mới',{exact:true}).fill(newPassword);
  await page.getByLabel('Nhập lại mật khẩu',{exact:true}).fill(newPassword);
  await page.getByRole('button',{name:'Đặt lại mật khẩu',exact:true}).click();
  await page.getByRole('heading',{name:'Đã đặt lại mật khẩu'}).waitFor();
  await page.screenshot({path:path.join(output,'local-auth-reset-complete.png')});
  assert.equal((await customer.request.get(`${api}/auth/me`)).status(),401);
  const rejected=await guest.request.post(`${api}/auth/login`,{data:{email:shopper.email,password}});
  assert.equal(rejected.status(),401);
  const loggedIn=await guest.request.post(`${api}/auth/login`,{data:{email:shopper.email,password:newPassword}});
  assert.equal(loggedIn.status(),201);
  const reused=await guest.request.post(`${api}/auth/password-reset/complete`,{data:{token:new URLSearchParams(new URL(resetLink).hash.slice(1)).get('token'),password:newPassword}});
  assert.equal(reused.status(),400);
  await page.close();
  console.log('PASS real STARTTLS email delivery into local QA inbox, browser reset, session revocation and one-time token.');
}

async function captureSignedPayosWebhook(page, customer, guest, shopper) {
  // Test-only payment attempts, served by the real local API. No provider link creation.
  const book=(await db.query("SELECT id,title,price FROM books WHERE title='Cây cam ngọt của tôi' ORDER BY id DESC LIMIT 1")).rows[0];
  const amount=Number(book.price);
  const createPending = async () => {
    const orderId=(await db.query(`INSERT INTO orders(user_id,customer_name,phone,address,note,total,gross_subtotal,total_discount,promotion_discount_amount,vip_discount_amount,status,payment_method,payment_deadline_at)
      VALUES($1,'Bạn đọc QA','0901111111','Địa chỉ QA','',$2,$2,0,0,0,'pending','payos',NOW()+INTERVAL '1 hour') RETURNING id`,[shopper.id,amount])).rows[0].id;
    await db.query(`INSERT INTO order_items(order_id,book_id,title,price,quantity,gross_line_total,discount_amount,net_line_total,promotion_discount_amount,vip_discount_amount)
      VALUES($1,$2,$3,$4,1,$4,0,$4,0,0)`,[orderId,book.id,book.title,amount]);
    const attempt=(await db.query(`INSERT INTO payments(order_id,provider,method,amount,status,provider_order_code,expires_at)
      VALUES($1,'payos','payos',$2,'pending',nextval('payment_order_code_seq'),NOW()+INTERVAL '1 hour') RETURNING provider_order_code`,[orderId,amount])).rows[0];
    return {orderId,orderCode:Number(attempt.provider_order_code)};
  };
  const signed = (data) => {
    const message=Object.keys(data).sort().map(key=>`${key}=${data[key] ?? ''}`).join('&');
    return {code:data.code ?? '00',desc:'QA signed event',success:data.code==='00',data,signature:createHmac('sha256',payosQaChecksum).update(message).digest('hex')};
  };
  const webhook = body => guest.request.post(`${api}/payments/payos/webhook`, {data:body});
  const pending=await createPending();
  const payload={orderCode:pending.orderCode,amount,description:'Bluebook QA',accountNumber:'0000000000',reference:`QA-${pending.orderCode}`,transactionDateTime:new Date().toISOString(),currency:'VND',paymentLinkId:`QA-${pending.orderCode}`,code:'00',desc:'Success'};
  await page.goto(`${web}/payment/return?orderId=${pending.orderId}`);
  await page.getByRole('heading',{name:'Đang xác nhận thanh toán…'}).waitFor();
  await page.locator('.commerce-receipt-card').waitFor();
  await page.screenshot({path:path.join(output,'local-payos-webhook-pending.png')});
  assert.equal((await webhook({...signed(payload),signature:'0'.repeat(64)})).status(),502);
  assert.equal((await webhook(signed({...payload,amount:amount+1}))).status(),400);
  assert.equal((await webhook(signed({...payload,currency:'USD'}))).status(),502);
  const {code: omittedCode,...missingCode}=payload;
  assert.equal((await webhook(signed(missingCode))).status(),502);
  assert.equal((await guest.request.get(`${api}/payments/orders/${pending.orderId}/status`)).status(),401);
  assert.equal((await (await customer.request.get(`${api}/payments/orders/${pending.orderId}/status`)).json()).payment.status,'pending');
  const responses=await Promise.all([webhook(signed(payload)),webhook(signed(payload))]);
  for (const response of responses) assert(response.ok());
  const results=await Promise.all(responses.map(response=>response.json()));
  assert.equal(results.filter(result=>result.duplicate).length,1);
  await page.getByRole('heading',{name:'Thanh toán thành công'}).waitFor();
  await page.getByText('Đã trả qua payOS',{exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'local-payos-webhook-success.png')});
  const persisted=(await db.query('SELECT status,provider_reference,provider_payment_link_id FROM payments WHERE order_id=$1',[pending.orderId])).rows;
  assert.deepEqual(persisted,[{status:'paid',provider_reference:payload.reference,provider_payment_link_id:payload.paymentLinkId}]);

  const failed=await createPending();
  const rejected=await webhook(signed({...payload,orderCode:failed.orderCode,reference:`QA-${failed.orderCode}`,paymentLinkId:`QA-${failed.orderCode}`,code:'01',desc:'Failed'}));
  assert(rejected.ok());
  await page.goto(`${web}/payment/return?orderId=${failed.orderId}`);
  await page.getByRole('heading',{name:'Thanh toán thất bại'}).waitFor();
  await page.locator('.commerce-receipt-card').waitFor();
  await page.screenshot({path:path.join(output,'local-payos-webhook-failure.png')});
  assert.equal((await (await customer.request.get(`${api}/payments/orders/${failed.orderId}/status`)).json()).payment.status,'failed');
  console.log('PASS real payOS SDK verification over local HTTP: malformed, tampered and wrong-amount events rejected; concurrent signed delivery credited once; browser pending/success/failure.');
}

async function captureDesignBookFrames(page) {
  const bookIds = new Map();
  for (const frame of bookFrames) {
    const design=frame.design;
    const prior=await db.query('SELECT id FROM books WHERE title=$1 AND author=$2',[frame.title,frame.author]);
    const result=prior.rows[0] ? await db.query(`UPDATE books SET price=$2,stock=$3,image_url=$4,category_id=(SELECT id FROM categories WHERE slug=$5),description=$6,
      publication_language=$7,publication_pages=$8,publication_format=$9 WHERE id=$1 RETURNING id`,[
      prior.rows[0].id,design.price,design.stockExample,frame.cover,design.categorySlug,design.description,design.publicationLanguage,design.publicationPages,design.publicationFormat]) :
      await db.query(`INSERT INTO books(title,author,price,stock,image_url,category_id,description,publication_language,publication_pages,publication_format)
        SELECT $1,$2,$3,$4,$5,id,$7,$8,$9,$10 FROM categories WHERE slug=$6 RETURNING id`,[
        frame.title,frame.author,design.price,design.stockExample,frame.cover,design.categorySlug,design.description,design.publicationLanguage,design.publicationPages,design.publicationFormat]);
    assert.equal(result.rowCount,1);
    bookIds.set(frame.slug,result.rows[0].id);
  }
  for (const frame of bookFrames) {
    await page.goto(`${web}/books/${bookIds.get(frame.slug)}`);
    await page.getByRole('heading',{name:frame.title,exact:true}).waitFor();
    const art=page.locator('.version-a-book-art--detail');
    assert(await art.getAttribute('data-artwork'),`Thiếu artwork cho ${frame.title}`);
    await page.getByText(`${frame.design.publicationPages} trang`,{exact:true}).waitFor();
    if (frame.design.stockExample===0) {
      assert.equal(await page.locator('.book-detail-quantity span').innerText(),'0');
      assert.equal(await page.locator('.book-detail-price span').innerText(),'Hết hàng');
      assert(await page.getByRole('button',{name:'Thêm vào giỏ',exact:false}).first().isDisabled());
    }
    await page.evaluate(()=>document.fonts.ready);
    await art.locator('img').evaluate(image=>image.decode());
    await page.screenshot({path:path.join(output,`local-book-detail-${frame.slug}.png`)});
    await page.goto(`${web}/books?q=${encodeURIComponent(frame.title)}`);
    await page.getByRole('button',{name:`Xem nhanh ${frame.title}`,exact:true}).click();
    const quick=page.getByRole('dialog',{name:frame.title,exact:true});
    await quick.locator('.version-a-book-art--quick img').evaluate(image=>image.decode());
    if (frame.design.stockExample===0) assert.equal(await quick.locator('.quick-book-price span[data-available]').innerText(),'Hết hàng');
    await page.screenshot({path:path.join(output,`local-book-quick-${frame.slug}.png`)});
    if (frame === bookFrames.at(-1)) {
      await page.setViewportSize({width:360,height:800});
      assert(await quick.evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth+1),'Quick View overflows mobile width');
      await page.screenshot({path:path.join(output,'local-book-quick-mobile.png')});
      await page.setViewportSize({width:1440,height:900});
    }
  }
  console.log('PASS 28 detail and 28 Quick View frames using the Figma reference prices, copy, publication metadata and stock examples in isolated QA.');
}

async function run() {
  mkdirSync(output, { recursive: true });
  await admin.query(`CREATE SCHEMA ${schema}`);
  schemaCreated = true;
  const backend = launch(path.join(root, 'backend'), ['dist/main.js'], {
    ...process.env, ...config, NODE_ENV: 'test', PORT: '3012', DATABASE_URL: url.toString(),
    SESSION_SECRET: randomBytes(32).toString('hex'), PAYOS_CLIENT_ID: payosWebhookQa ? 'qa-local-client' : '', PAYOS_API_KEY: payosWebhookQa ? 'qa-local-api-key' : '', PAYOS_CHECKSUM_KEY: payosWebhookQa ? payosQaChecksum : '',
    SMTP_HOST: smtpQa ? '127.0.0.1' : '', SMTP_FROM: smtpQa ? 'bluebook@qa.local' : '', SMTP_USER: '', SMTP_PASS: '',
    ...(smtpQa ? { SMTP_PORT:'1587', PASSWORD_RESET_BASE_URL:web, NODE_EXTRA_CA_CERTS:path.join(output,'smtp-qa-cert.pem') } : {}),
  });
  const frontend = launch(path.join(root, 'frontend'), ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5182', '--strictPort'], process.env);
  await Promise.all([ready(`${api}/health`, backend), ready(web, frontend)]);
  await db.query("UPDATE bluk_campaigns SET start_date=CURRENT_DATE-2, end_date=CURRENT_DATE+2 WHERE code='LUCKY_BOX_2026'");
  const featured = [
    ['Cây cam ngọt của tôi', 'José Mauro de Vasconcelos', 108000, 'orange-book.png'],
    ['Ngàn năm áo mũ', 'Trần Quang Đức', 529000, 'ao-mu-book.png'],
    ['Nhà giả kim', 'Paulo Coelho', 79000, 'alchemist-book.png'],
  ];
  for (const [title, author, price, cover] of featured) {
    await db.query(`
      INSERT INTO books(title,author,price,stock,image_url,category_id)
      SELECT $1,$2,$3,5,$4,id FROM categories WHERE slug='van-hoc'`,
      [title, author, price, `/bluebook/version-a/home/${cover}`],
    );
  }

  browser = await chromium.launch({
    executablePath: process.env.BLUEBOOK_QA_BROWSER || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    headless: true,
  });
  const customer = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const guest = await browser.newContext();
  assert.equal((await guest.request.get(`${api}/account/saved-books`)).status(), 401);
  const filtered = await guest.request.get(`${api}/books?belowPrice=120000&sort=price_asc&limit=2`);
  assert.equal(filtered.status(), 200, await filtered.text());
  const filteredBooks = await filtered.json();
  assert.equal(filteredBooks.items.length, 2);
  assert(filteredBooks.total >= filteredBooks.items.length);
  assert(filteredBooks.items[0].price <= filteredBooks.items[1].price && filteredBooks.items[1].price < 120000);
  assert.equal((await guest.request.get(`${api}/books?sort=bestselling`)).status(), 200);
  assert.equal((await guest.request.get(`${api}/books?sort=invalid`)).status(), 400);
  const taxonomy = await (await guest.request.get(`${api}/categories`)).json();
  const science = taxonomy.find(category => category.slug === 'khoa-hoc-tri-thuc');
  const technology = taxonomy.find(category => category.slug === 'cong-nghe');
  assert(science && technology && technology.parent_id === science.id);
  const scienceBooks = await (await guest.request.get(`${api}/books?category=khoa-hoc-tri-thuc`)).json();
  assert(scienceBooks.items.some(book => book.category_slug === 'cong-nghe'));
  const shopper = await register(customer, 'Bạn đọc QA');
  const second = await browser.newContext();
  const secondUser = await register(second, 'Bạn đọc thứ hai');
  const adminContext = await browser.newContext();
  const adminUser = await register(adminContext, 'Quản trị QA');
  await db.query("UPDATE users SET role='admin' WHERE id=$1", [adminUser.id]);
  assert.equal((await adminContext.request.get(`${api}/account/saved-books`)).status(), 403);
  if (process.env.BLUEBOOK_QA_LAST_COPY === '1') {
    const book = (await db.query("UPDATE books SET stock=1 WHERE title='Cây cam ngọt của tôi' RETURNING id")).rows[0];
    const responses = await Promise.all([customer, second].map(context => context.request.post(`${api}/orders`, {
      data: {
        idempotencyKey: require('node:crypto').randomUUID(), paymentMethod: 'cod',
        recipientName: 'Bạn đọc QA', phone: '0900000000', addressLine: '24 Lạch Tray',
        ward: 'Phường QA', district: 'Quận QA', province: 'Hải Phòng',
        items: [{ bookId: book.id, quantity: 1 }],
      },
    })));
    assert.deepEqual(responses.map(response => response.status()).sort(), [201, 400]);
    const rejected = await responses.find(response => response.status() === 400).json();
    assert.match(rejected.message, /chỉ còn 0 cuốn/);
    assert.equal((await db.query('SELECT stock FROM books WHERE id=$1', [book.id])).rows[0].stock, 0);
    assert.equal((await db.query('SELECT count(*)::int n FROM orders')).rows[0].n, 1);
    console.log('PASS concurrent last-copy checkout: one order and one out-of-stock response.');
    return;
  }
  assert.equal((await customer.request.put(`${api}/account/saved-books/2147483648`)).status(), 400);
  assert.equal((await customer.request.put(`${api}/account/saved-books/2147483647`)).status(), 404);

  for (const context of [customer, second, adminContext, guest]) {
    await context.route('**/api/**', async route => {
      const url = new URL(route.request().url());
      try { await route.fulfill({ response: await route.fetch({ url: `${api}${url.pathname.slice(4)}${url.search}` }) }); }
      catch { await route.abort().catch(() => undefined); }
    });
  }

  const page = await customer.newPage();
  const pageErrors = [];
  const assetErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('response', response => {
    if (!response.ok() && response.status() !== 304 && new URL(response.url()).pathname.startsWith('/bluebook/version-a/')) assetErrors.push(response.url());
  });
  if (process.env.BLUEBOOK_QA_FOCUSED === '1' || process.env.BLUEBOOK_QA_FINANCE_STATES === '1' || smtpQa || payosWebhookQa || designVisualQa || artworkQa) {
    if (designVisualQa) await captureDesignBookFrames(page);
    else if (payosWebhookQa) await captureSignedPayosWebhook(page,customer,guest,shopper);
    else if (smtpQa) { await captureArtworkContinuity(page,customer,adminContext,shopper); await captureSmtpFlow(guest,customer,shopper); }
    else if (artworkQa) await captureArtworkContinuity(page,customer,adminContext,shopper);
    else if (process.env.BLUEBOOK_QA_FINANCE_STATES === '1') await captureFinanceStates(page,customer,adminContext,shopper);
    else await captureReleaseAndAuth(page,customer,guest,adminContext,shopper);
    if (process.env.BLUEBOOK_QA_GIFT_FRAMES === '1') await captureGiftFrames();
    const adminPage = await adminContext.newPage();
    await adminPage.goto(`${web}/admin`);
    await adminPage.getByRole('link',{name:'Tổng quan'}).waitFor();
    await adminPage.screenshot({path:path.join(output,'local-admin.png')});
    assert.deepEqual(pageErrors,[]);assert.deepEqual(assetErrors,[]);
    console.log('PASS focused browser tests and admin smoke.');
    return;
  }
  await page.goto(`${web}/books`);
  const catalog = page.locator('.book-grid .book-card');
  await catalog.first().waitFor();
  const filter = page.getByRole('button', { name: 'Dưới 120.000₫', exact: true });
  await filter.click();
  await page.waitForURL('**/books?belowPrice=120000');
  await catalog.first().waitFor();
  await page.reload();
  assert.equal(await filter.getAttribute('aria-pressed'), 'true');
  await filter.click();
  await page.waitForURL('**/books');
  await catalog.first().waitFor();
  await page.screenshot({ path: path.join(output, 'local-catalog.png') });
  await page.goto(`${web}/books?q=QA_no_matching_title_123`);
  await page.getByRole('heading', { name: 'Chưa tìm thấy sách phù hợp' }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-catalog-empty.png') });
  await page.route('**/api/books?*', route => route.fulfill({ status: 503, json: { message: 'QA unavailable' } }));
  await page.goto(`${web}/books`);
  await page.getByRole('heading', { name: 'Không tải được danh sách sách' }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-catalog-error.png') });
  await page.unroute('**/api/books?*');
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await catalog.first().waitFor();
  await page.goto(`${web}/books/2147483647`);
  await page.getByRole('heading', { name: 'Sách hiện không khả dụng' }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-book-unavailable.png') });
  await page.goto(`${web}/books`);
  await catalog.first().waitFor();
  await checkViewports(page, 'Catalog');
  const title = await catalog.first().locator('h3').innerText();
  const id = Number((await catalog.first().locator('h3 a').getAttribute('href')).split('/').pop());
  await catalog.first().getByRole('button', { name: `Lưu ${title}`, exact: true }).click();
  await catalog.first().getByRole('button', { name: `Bỏ lưu ${title}`, exact: true }).waitFor();
  const saveAgain = await customer.request.put(`${api}/account/saved-books/${id}`);
  assert.equal(saveAgain.status(), 200);
  assert.equal((await (await customer.request.get(`${api}/account/saved-books`)).json()).length, 1);
  assert.deepEqual(await (await second.request.get(`${api}/account/saved-books`)).json(), []);
  assert.equal((await second.request.delete(`${api}/account/saved-books/${id}`)).status(), 204);

  await page.locator('.site-header').getByRole('link', { name: 'Sách đã lưu', exact: true }).click();
  await page.reload();
  await page.getByRole('heading', { name: title, exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-saved.png') });
  await page.getByRole('button', { name: `Xem nhanh ${title}`, exact: true }).click();
  const quick = page.getByRole('dialog', { name: title });
  await quick.waitFor();
  await page.screenshot({ path: path.join(output, 'local-quick-view.png') });
  await page.keyboard.press('Escape');
  await quick.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: `Xem nhanh ${title}`, exact: true }).click();
  await quick.getByRole('button', { name: 'Thêm vào giỏ' }).click();
  const miniCart = page.getByRole('dialog', { name: 'Giỏ hàng nhanh' });
  await miniCart.getByText(title, { exact: true }).waitFor();
  await miniCart.getByRole('button', { name: 'Xem giỏ hàng' }).click();
  await page.waitForURL('**/cart');
  await page.getByText(title, { exact: true }).first().waitFor();

  await page.goto(`${web}/saved`);
  await page.getByRole('heading', { name: title, exact: true }).waitFor();
  await checkViewports(page, 'Saved books', async (width, height) => {
    await page.getByRole('button', { name: `Xem nhanh ${title}`, exact: true }).click();
    await quick.waitFor();
    const box = await quick.boundingBox();
    assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height);
    await page.keyboard.press('Escape');
  });
  await page.getByRole('button', { name: `Bỏ lưu ${title}`, exact: true }).click();
  await page.getByText('Bạn chưa lưu sách nào.').waitFor();
  await page.goto(`${web}/admin`);
  await page.waitForURL('**/account/profile');
  await page.setViewportSize({ width: 1440, height: 900 });
  const profile = page.locator('.account-profile-view');
  await profile.getByRole('heading', { name: 'Thông tin cá nhân' }).waitFor();
  await profile.getByText('Bạn đọc QA', { exact: true }).waitFor();
  await profile.getByText('Chưa cập nhật', { exact: true }).waitFor();
  await page.getByRole('link', { name: 'Trở về cửa hàng', exact: true }).waitFor();
  assert.equal(await page.locator('#primary-navigation').count(), 0);
  const address = await customer.request.post(`${api}/addresses`, {
    data: { recipientName: 'Người nhận QA', phone: '0901111111', addressLine: '24 Đường Kiểm Thử', isDefault: true },
  });
  assert.equal(address.status(), 201);
  await profile.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  await profile.getByRole('heading', { name: 'Chỉnh sửa hồ sơ' }).waitFor();
  await profile.getByLabel('Họ và tên').fill('Bạn đọc Bluebook');
  await profile.getByLabel('Điện thoại').fill('abc');
  await profile.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await profile.getByRole('alert').waitFor();
  await profile.getByLabel('Điện thoại').fill('090 000 0000');
  await page.screenshot({ path: path.join(output, 'local-profile-edit.png') });
  await profile.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await profile.getByText('Đã cập nhật thông tin.').waitFor();
  await page.reload();
  await profile.getByText('090 000 0000', { exact: true }).waitFor();
  await profile.getByText('24 Đường Kiểm Thử', { exact: true }).waitFor();
  const addressList = await (await customer.request.get(`${api}/addresses`)).json();
  assert.equal(addressList[0].phone, '0901111111');
  const nameOnly = await customer.request.patch(`${api}/account/profile`, { data: { name: 'Bạn đọc Bluebook' } });
  assert.equal((await nameOnly.json()).phone, '090 000 0000');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(output, 'local-profile.png') });
  await checkViewports(page, 'Profile');

  const emptyAddressPage = await second.newPage();
  await emptyAddressPage.setViewportSize({ width: 1440, height: 900 });
  await emptyAddressPage.goto(`${web}/account/addresses`);
  await emptyAddressPage.getByRole('heading', { name: 'Bạn muốn nhận sách ở đâu?' }).waitFor();
  await emptyAddressPage.screenshot({ path: path.join(output, 'local-address-empty.png') });
  await emptyAddressPage.close();

  await page.getByRole('link', { name: 'Sổ địa chỉ', exact: true }).click();
  await page.getByRole('heading', { name: 'Giao đến nơi khác?' }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-address-single.png') });
  await page.getByRole('link', { name: 'Thêm địa chỉ' }).click();
  await page.getByRole('heading', { name: 'Thêm địa chỉ', exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-address-add.png') });
  await page.getByRole('button', { name: 'Lưu địa chỉ' }).click();
  await page.getByText('Vui lòng nhập địa chỉ giao hàng.').waitFor();
  await page.getByLabel('Người nhận').fill('Độc giả nhận sách');
  await page.getByLabel('Số điện thoại').fill('090 123 4567');
  await page.getByLabel('Địa chỉ giao sách').fill('12 Lạch Tray, phường Gia Viên, Hải Phòng');
  await page.getByLabel('Ghi chú').fill('Gọi trước khi giao');
  await page.getByRole('button', { name: 'Lưu địa chỉ' }).click();
  await page.getByRole('heading', { name: 'Độc giả nhận sách' }).waitFor();
  const moreAddresses = [];
  for (const recipientName of ['Bạn đọc Hà Nội', 'Bạn đọc Đà Nẵng', 'Bạn đọc Hải Phòng']) {
    const response = await customer.request.post(`${api}/addresses`, { data: {
      recipientName, phone: '0900000011', addressLine: 'Phòng 802, tòa A, 458 Minh Khai',
      ward: 'Phường Vĩnh Tuy', district: 'Hai Bà Trưng', province: 'Hà Nội',
    } });
    assert.equal(response.status(), 201);
    moreAddresses.push(await response.json());
  }
  await page.reload();
  await page.getByText('1–4 trong 5 địa chỉ', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-address-list.png') });
  await checkViewports(page, 'Address book');
  await page.getByRole('link', { name: 'Sửa địa chỉ của Bạn đọc Hà Nội' }).click();
  await page.getByLabel('Ghi chú').fill('Gửi ở lễ tân');
  await page.screenshot({ path: path.join(output, 'local-address-edit.png') });
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await page.getByText('Ghi chú · Gửi ở lễ tân', { exact: true }).waitFor();
  const edited = (await (await customer.request.get(`${api}/addresses`)).json()).find(item => item.id === moreAddresses[0].id);
  assert.equal(edited.ward, 'Phường Vĩnh Tuy');
  assert.equal(edited.district, 'Hai Bà Trưng');
  const alternative = page.locator('.address-book-card').filter({ hasText: 'Độc giả nhận sách' });
  await alternative.getByRole('button', { name: 'Đặt làm mặc định' }).click();
  await alternative.getByText('Mặc định', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-address-default.png') });
  const defaultAddress = page.locator('.address-book-card').filter({ hasText: 'Người nhận QA' });
  await defaultAddress.getByRole('button', { name: 'Đặt làm mặc định' }).click();
  await defaultAddress.getByText('Mặc định', { exact: true }).waitFor();
  await page.getByRole('link', { name: 'Trang 2', exact: true }).click();
  const removeAddressLink = page.getByRole('link', { name: 'Xóa địa chỉ của Bạn đọc Hải Phòng' });
  await removeAddressLink.click();
  await page.getByRole('heading', { name: 'Xóa địa chỉ?' }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-address-delete.png') });
  await page.getByRole('link', { name: 'Giữ địa chỉ' }).click();
  await removeAddressLink.click();
  await page.getByRole('button', { name: 'Xóa địa chỉ', exact: true }).click();
  await page.getByText('4 địa chỉ nhận sách', { exact: true }).waitFor();
  for (const item of moreAddresses.slice(0, 2)) {
    assert.equal((await customer.request.delete(`${api}/addresses/${item.id}`)).status(), 200);
  }

  await page.goto(web);
  await page.locator('.home-editorial-shelf .book-card').first().waitFor();
  await page.getByRole('button', { name: 'Banner tiếp theo' }).click();
  await page.getByRole('heading', { name: 'Bến cảng của Zorba' }).waitFor();
  await page.getByRole('button', { name: 'Banner 1', exact: true }).click();
  await page.getByRole('heading', { name: 'Mùa cam của Zezé.' }).waitFor();
  await page.getByRole('button', { name: 'Xem nhanh Cây cam ngọt của tôi' }).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(output, 'local-home.png'), animations: 'disabled' });
  await checkViewports(page, 'Home');
  await page.getByRole('button', { name: 'Danh mục sách' }).click();
  const categoriesDialog = page.getByRole('dialog', { name: 'Danh mục sách' });
  await categoriesDialog.getByRole('link', { name: /Văn học/ }).waitFor();
  await categoriesDialog.getByRole('link', { name: 'Tiểu thuyết', exact: true }).waitFor();
  assert.equal(await categoriesDialog.getByRole('link', { name: 'Công nghệ', exact: true }).getAttribute('href'), '/books?category=cong-nghe');
  await page.screenshot({ path: path.join(output, 'local-category-menu.png') });
  await page.keyboard.press('Escape');
  await categoriesDialog.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Tìm sách, tác giả hoặc chủ đề' }).click();
  const searchDialog = page.getByRole('dialog', { name: /Tìm trong/ });
  await searchDialog.getByRole('searchbox', { name: 'Từ khóa tìm sách' }).fill('Cây cam');
  await searchDialog.getByRole('button', { name: 'Dưới 120.000₫', exact: true }).click();
  await searchDialog.getByRole('button', { name: 'Xem nhanh Cây cam ngọt của tôi' }).click();
  await page.getByRole('dialog', { name: 'Cây cam ngọt của tôi', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Đóng xem nhanh' }).click();
  await page.screenshot({ path: path.join(output, 'local-search-overlay.png') });
  await searchDialog.getByRole('button', { name: 'Tìm sách', exact: true }).click();
  await page.waitForURL(url => url.pathname === '/books' && url.searchParams.get('q') === 'Cây cam' && url.searchParams.get('belowPrice') === '120000');
  await page.setViewportSize({ width: 1440, height: 752 });
  await page.goto(`${web}/rewards`);
  await page.getByRole('heading', { name: 'Điểm danh', exact: true }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(output, 'local-bluk.png') });
  await checkViewports(page, 'Bluk');
  assert.equal(await page.locator('.rewards-days li').count(), 7);
  assert.equal(await page.locator('.rewards-gift-art[data-box]').count(), 6);
  await page.getByRole('button', { name: /Nhận \d+ Bluk/ }).click();
  await page.getByRole('button', { name: /Đã nhận \d+ Bluk/ }).waitFor();
  assert(await page.getByRole('button', { name: /Đã nhận \d+ Bluk/ }).isDisabled());
  await page.screenshot({ path: path.join(output, 'local-bluk-checked-in.png') });
  await page.getByRole('button', { name: /Mở hộp quà 2/ }).click();
  await page.getByText('Đang mở hộp…', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-bluk-opening.png'), animations: 'disabled' });
  await page.getByText('Đã cộng vào số dư Bluk', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-bluk-receipt.png'), animations: 'disabled' });
  await page.getByRole('button', { name: 'Xem số dư mới' }).click();
  await page.reload();
  await page.getByText('Đã cộng vào số dư của bạn', { exact: true }).waitFor();
  assert.equal(await page.locator('.rewards-box').count(), 0);
  assert.equal(await page.locator('.rewards-inline-history li').count(), 2);
  await page.screenshot({ path: path.join(output, 'local-bluk-exhausted.png') });
  await page.getByRole('link', { name: 'Lịch sử giao dịch' }).click();
  await page.getByRole('heading', { name: 'Lịch sử Bluk' }).waitFor();
  assert.equal(await page.locator('.rewards-history-list li').count(), 2);
  await page.screenshot({ path: path.join(output, 'local-bluk-history.png') });
  await page.getByRole('link', { name: 'Về Bluk' }).click();
  await page.getByRole('link', { name: 'Thể lệ nhận Bluk' }).click();
  await page.getByRole('heading', { name: 'Cách nhận Bluk' }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-bluk-rules.png') });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${web}/books`);
  await catalog.nth(1).waitFor();
  const retainedTitle = await catalog.nth(1).locator('h3').innerText();
  await catalog.nth(1).getByRole('button', { name: `Xem nhanh ${retainedTitle}` }).click();
  await page.getByRole('dialog', { name: retainedTitle }).getByRole('button', { name: 'Thêm vào giỏ' }).click();
  await page.goto(`${web}/cart`);
  const retained = page.getByRole('checkbox', { name: `Chọn ${retainedTitle}`, exact: true });
  await retained.uncheck();
  await page.reload();
  assert.equal(await retained.isChecked(), false);
  await page.screenshot({ path: path.join(output, 'local-cart.png') });
  await checkViewports(page, 'Cart');
  const originalStock = (await db.query('SELECT stock FROM books WHERE id=$1',[id])).rows[0].stock;
  await db.query('UPDATE books SET stock=0 WHERE id=$1',[id]);
  await page.reload();
  await page.getByText('Tồn kho đã thay đổi', { exact: true }).waitFor();
  assert(await page.getByRole('button', { name: 'Tiến hành đặt hàng' }).isDisabled());
  await page.screenshot({ path: path.join(output, 'local-cart-stock-change.png') });
  await db.query('UPDATE books SET stock=$1 WHERE id=$2',[originalStock,id]);
  await page.route('**/api/books/quotes', route => route.fulfill({ status: 503, json: { message: 'QA unavailable' } }));
  await page.reload();
  await page.getByText('Không thể xác minh giá và tồn kho.', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-cart-stock-error.png') });
  await page.unroute('**/api/books/quotes');
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await page.getByRole('button', { name: 'Tiến hành đặt hàng' }).click();
  await page.waitForURL(`**/checkout?books=${id}`);
  await page.getByText('24 Đường Kiểm Thử', { exact: true }).waitFor();
  const changeAddress = page.getByRole('button', { name: /Thay đổi/ });
  await changeAddress.click();
  const addressPicker = page.getByRole('dialog', { name: 'Chọn địa chỉ nhận hàng' });
  await addressPicker.getByRole('radio', { name: /Người nhận QA/ }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-checkout-address.png') });
  await addressPicker.getByRole('radio', { name: /Độc giả nhận sách/ }).check();
  await page.keyboard.press('Escape');
  await addressPicker.waitFor({ state: 'hidden' });
  await page.locator('.checkout-selected-address').getByText('Người nhận QA').waitFor();
  await page.setViewportSize({ width: 320, height: 740 });
  await changeAddress.click();
  const pickerBounds = await addressPicker.boundingBox();
  assert(pickerBounds && pickerBounds.x >= 0 && pickerBounds.x + pickerBounds.width <= 320);
  await addressPicker.getByRole('radio', { name: /Độc giả nhận sách/ }).check();
  await addressPicker.getByRole('button', { name: 'Chọn địa chỉ', exact: true }).click();
  await page.locator('.checkout-selected-address').getByText('Độc giả nhận sách').waitFor();
  await page.setViewportSize({ width: 1440, height: 900 });
  await changeAddress.click();
  await addressPicker.getByRole('button', { name: 'Thêm địa chỉ' }).click();
  await page.locator('.checkout-new-address').getByLabel('Người nhận').waitFor();
  await page.locator('.checkout-new-address').getByRole('button', { name: 'Hủy', exact: true }).click();
  await page.locator('.checkout-selected-address').getByText('Độc giả nhận sách').waitFor();
  assert.equal(await page.locator('.checkout-items').getByText(retainedTitle, { exact: true }).count(), 0);
  const blukToggle = page.getByRole('switch', { name: 'Sử dụng Bluk' });
  await blukToggle.click();
  await page.getByText(/Đã áp dụng .* Bluk/).waitFor();
  await page.screenshot({ path: path.join(output, 'local-checkout.png') });
  await checkViewports(page, 'Checkout');
  await page.getByRole('button', { name: 'Xác nhận đặt hàng', exact: true }).click();
  await page.waitForURL('**/order/success?orderId=*');
  await page.getByRole('heading', { name: 'Đã nhận đơn hàng' }).waitFor();
  await page.getByText(/Bluk dùng cho đơn/).waitFor();
  await page.screenshot({ path: path.join(output, 'local-order-success.png') });
  await checkViewports(page, 'Order receipt');
  const orderId = new URL(page.url()).searchParams.get('orderId');
  const placed = await (await customer.request.get(`${api}/orders/${orderId}`)).json();
  assert.deepEqual(placed.items.map(item => item.bookId), [id]);
  assert.equal(placed.shipping_recipient_name, 'Độc giả nhận sách');
  assert.equal(placed.shipping_phone, '0901234567');
  assert(placed.bluk_used > 0 && placed.cash_payable > 0);
  await page.goto(`${web}/cart`);
  await retained.waitFor();
  assert.equal(await page.getByRole('checkbox', { name: `Chọn ${title}`, exact: true }).count(), 0);
  await db.query("INSERT INTO bluk_ledger(user_id,type,amount,reason) VALUES($1,'ADJUSTMENT',1000000,'Checkout QA fixture')", [shopper.id]);
  await retained.check();
  await page.getByRole('button', { name: 'Tiến hành đặt hàng' }).click();
  await page.getByRole('switch', { name: 'Sử dụng Bluk' }).click();
  await page.getByRole('heading', { name: 'Thanh toán bằng Bluk' }).waitFor();
  assert.equal(await page.getByRole('radio', { name: /payOS/ }).count(), 0);
  await page.getByRole('button', { name: 'Xác nhận đặt hàng', exact: true }).click();
  await page.getByRole('heading', { name: 'Đã thanh toán bằng Bluk' }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-bluk-order.png') });
  await page.screenshot({ path: path.join(output, 'local-receipt-bluk-full.png') });
  const prepaidId = new URL(page.url()).searchParams.get('orderId');
  const prepaid = await (await customer.request.get(`${api}/orders/${prepaidId}`)).json();
  assert.equal(prepaid.cash_payable, 0);
  assert.equal(prepaid.bluk_status, 'spent');
  await page.goto(`${web}/cart`);
  await page.getByRole('heading', { name: 'Giỏ hàng của bạn đang trống' }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-cart-empty.png') });
  await page.goto(`${web}/checkout`);
  await page.getByRole('heading', { name: 'Chưa có sách để đặt' }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-checkout-empty.png') });

  // Insert a test-only payment that the real status endpoint serves. No provider requests are made.
  const fixture = await db.query(`
    INSERT INTO orders(user_id,customer_name,phone,address,note,total,gross_subtotal,total_discount,promotion_discount_amount,vip_discount_amount,status,payment_method,payment_deadline_at)
    VALUES($1,'Bạn đọc QA','0901111111','24 Đường Kiểm Thử','',10000,10000,0,0,0,'pending','payos',NOW()+INTERVAL '1 hour')
    RETURNING id`, [shopper.id]);
  const pendingId = fixture.rows[0].id;
  await db.query(`INSERT INTO order_items(order_id,book_id,title,price,quantity,gross_line_total,discount_amount,net_line_total,promotion_discount_amount,vip_discount_amount)
    SELECT $1,id,title,price,1,price,0,price,0,0 FROM books WHERE title IN ('Cây cam ngọt của tôi','Nhà giả kim')`, [pendingId]);
  const fixtureTotal = Number((await db.query('SELECT SUM(gross_line_total) AS total FROM order_items WHERE order_id=$1', [pendingId])).rows[0].total);
  await db.query('UPDATE orders SET total=$1,gross_subtotal=$1 WHERE id=$2', [fixtureTotal,pendingId]);
  await db.query(`
    INSERT INTO payments(order_id,provider,method,amount,status,provider_order_code,expires_at)
    VALUES($1,'payos','payos',$3,'pending',$2,NOW()+INTERVAL '1 hour')`, [pendingId, pendingId, fixtureTotal]);
  await page.goto(`${web}/payment/return?orderId=${pendingId}`);
  await page.getByRole('heading', { name: 'Đang xác nhận thanh toán…' }).waitFor();
  await page.locator('.commerce-receipt-card').waitFor();
  await page.screenshot({ path: path.join(output, 'local-payment-pending.png') });
  await db.query("UPDATE payments SET status='paid',paid_at=NOW() WHERE order_id=$1", [pendingId]);
  await db.query("UPDATE orders SET status='approved' WHERE id=$1", [pendingId]);
  await page.getByRole('heading', { name: 'Thanh toán thành công' }).waitFor();
  await page.getByText('Đã trả qua payOS', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-payment-success.png') });
  await db.query("UPDATE orders SET status='pending' WHERE id=$1", [pendingId]);
  for (const [status, heading, file] of [['failed','Thanh toán thất bại','failure'], ['cancelled','Đã hủy thanh toán','cancel']]) {
    await db.query('UPDATE payments SET status=$1,paid_at=NULL WHERE order_id=$2', [status,pendingId]);
    await page.goto(`${web}/payment/${status === 'cancelled' ? 'cancel' : 'return'}?orderId=${pendingId}`);
    await page.getByRole('heading', { name: heading }).waitFor();
    await page.locator('.commerce-receipt-card').waitFor();
    await page.screenshot({ path: path.join(output, `local-payment-${file}.png`) });
  }
  await db.query("UPDATE payments SET status='paid',paid_at=NOW() WHERE order_id=$1", [pendingId]);
  await db.query("UPDATE orders SET status='approved' WHERE id=$1", [pendingId]);
  await page.goto(`${web}/orders?orderId=${pendingId}`);
  await page.getByRole('heading', { name: 'Đang chuẩn bị' }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-shipping-preparing.png') });

  await customer.request.patch(`${api}/notifications/read-all`);
  await db.query(`
    INSERT INTO notifications(user_id,category,type,title,message,target_url,event_key,read_at,created_at)
    SELECT $1, CASE idx % 3 WHEN 0 THEN 'ORDER' WHEN 1 THEN 'PAYMENT' ELSE 'PRODUCT' END,
      'QA_SAMPLE','Thông báo thử số ' || idx,'Cập nhật cho bạn đọc.','/orders','VERSION_A_QA:' || idx,
      CASE WHEN idx <= 3 THEN NOW() END,NOW()+idx*INTERVAL '1 millisecond'
    FROM generate_series(1,6) idx ORDER BY idx`, [shopper.id]);
  await page.goto(web);
  const bell = page.getByRole('button', { name: 'Thông báo, 3 chưa đọc' });
  await bell.click();
  const noticePanel = page.getByRole('dialog', { name: 'Thông báo' });
  await noticePanel.waitFor();
  try { await noticePanel.getByRole('button', { name: /Thông báo thử số 6/ }).waitFor({timeout:10000}); }
  catch (error) {
    console.log('Notification panel:', await noticePanel.innerText());
    const notices = await (await customer.request.get(`${api}/notifications?limit=3&page=1`)).json();
    console.log('Notification API titles:', notices.items?.map(item => item.title), 'unread:', notices.unreadCount);
    await page.screenshot({ path: path.join(output, 'local-notification-qa-error.png') });
    throw error;
  }
  assert.equal(await noticePanel.locator('.notification-row').count(), 3);
  await page.screenshot({ path: path.join(output, 'local-notification-popover.png') });
  await page.keyboard.press('Escape');
  await noticePanel.waitFor({ state: 'hidden' });
  assert(await bell.evaluate(element => element === document.activeElement));
  await bell.click();
  await noticePanel.getByRole('link', { name: 'Xem tất cả thông báo' }).click();
  await page.getByRole('button', { name: /Thông báo thử số 6/ }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-notifications.png') });
  await page.getByRole('link', { name: /Trang sau/ }).click();
  await page.getByText(/Trang 2 \/ /).waitFor();
  assert.equal(await page.getByRole('link', { name: /Trang sau/ }).count(), 0);
  await page.screenshot({ path: path.join(output, 'local-notification-last-page.png') });
  await page.getByRole('link', { name: 'Chưa đọc (3)' }).click();
  await page.getByRole('button', { name: /Thông báo thử số 6/ }).waitFor();
  assert.equal(await page.locator('.notification-row').count(), 3);
  await page.getByRole('button', { name: /Thông báo thử số 6/ }).click();
  await page.waitForURL('**/orders');
  await page.goto(`${web}/notifications?category=unread`);
  await page.getByRole('link', { name: 'Chưa đọc (2)' }).waitFor();
  await page.getByRole('button', { name: 'Đánh dấu tất cả đã đọc' }).click();
  await page.getByText('Không có thông báo chưa đọc', { exact: true }).waitFor();
  const emptyNotifications = await second.newPage();
  await emptyNotifications.setViewportSize({ width: 1440, height: 900 });
  let recoverList = false;
  let releaseFirstList;
  const holdFirstList = new Promise(resolve => { releaseFirstList = resolve; });
  await emptyNotifications.route(url => url.pathname === '/api/notifications', async route => {
    if (recoverList) return route.fallback();
    await holdFirstList;
    await route.fulfill({ status: 503, json: { message: 'QA error' } });
  });
  await emptyNotifications.goto(`${web}/notifications`);
  await emptyNotifications.getByRole('status', { name: 'Đang tải thông báo' }).waitFor();
  await emptyNotifications.screenshot({ path: path.join(output, 'local-notification-loading.png') });
  releaseFirstList();
  await emptyNotifications.getByRole('alert').getByText('Chưa tải được thông báo').waitFor();
  await emptyNotifications.screenshot({ path: path.join(output, 'local-notification-error.png') });
  recoverList = true;
  await emptyNotifications.getByRole('button', { name: 'Thử lại' }).click();
  await emptyNotifications.getByText('Chưa có thông báo', { exact: true }).waitFor();
  await emptyNotifications.screenshot({ path: path.join(output, 'local-notification-empty.png') });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.getByRole('link', { name: 'Thanh toán và hoàn tiền' }).click();
  await page.getByRole('button', { name: /Thông báo thử số 4/ }).waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.getByRole('button', { name: 'Thông báo', exact: true }).click();
  const mobilePanel = await noticePanel.boundingBox();
  assert(mobilePanel && mobilePanel.x >= 0 && mobilePanel.x + mobilePanel.width <= 320);

  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [tier, spend] of [['member', 0], ['silver', 1800000], ['gold', 2700000], ['platinum', 1750000]]) {
    if (spend) await db.query(`
      INSERT INTO orders(user_id,customer_name,phone,address,note,total,gross_subtotal,total_discount,promotion_discount_amount,vip_discount_amount,status,payment_method)
      VALUES($1,'Bạn đọc QA','0901111111','24 Đường Kiểm Thử','',$2,$3,0,0,0,'completed','cod')`, [shopper.id, spend, spend]);
    await page.goto(`${web}/account/membership`);
    await page.locator(`.vip-ex-libris[data-tier="${tier}"]`).waitFor();
    await page.screenshot({ path: path.join(output, `local-${tier}.png`) });
  }
  await checkViewports(page, 'Membership');

  await page.goto(`${web}/account/security`);
  await page.getByLabel('Mật khẩu hiện tại', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-security.png') });
  await checkViewports(page, 'Security');
  const updatedPassword = `${password}Va1`;
  await page.getByLabel('Mật khẩu hiện tại', { exact: true }).fill(password);
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill(updatedPassword);
  await page.getByLabel('Xác nhận mật khẩu', { exact: true }).fill('Mismatch123!');
  await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await page.getByRole('alert').getByText('Mật khẩu xác nhận không khớp.').waitFor();
  await page.getByLabel('Xác nhận mật khẩu', { exact: true }).fill(updatedPassword);
  await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await page.getByText('Đã đổi mật khẩu thành công.', { exact: true }).waitFor();
  await db.query("UPDATE users SET auth_provider='google' WHERE id=$1", [secondUser.id]);
  await emptyNotifications.goto(`${web}/account/security`);
  await emptyNotifications.getByRole('link', { name: 'Quản lý tài khoản Google' }).waitFor();
  assert.equal(await emptyNotifications.getByLabel('Mật khẩu hiện tại', { exact: true }).count(), 0);
  await emptyNotifications.screenshot({ path: path.join(output, 'local-security-google.png') });

  const titleForPurchase = 'Cây cam ngọt của tôi';
  const fixtureBook = (await db.query(`
    UPDATE books SET publication_language='Tiếng Việt',publication_pages=256,publication_format='Bìa mềm'
    WHERE title=$1 RETURNING id`, [titleForPurchase])).rows[0];
  await page.goto(`${web}/books/${fixtureBook.id}`);
  await page.getByRole('heading', { name: titleForPurchase, exact: true }).waitFor();
  await page.getByText('256 trang', { exact: true }).waitFor();
  await checkViewports(page, 'Book detail');
  await page.getByRole('button', { name: 'Tăng số lượng' }).click();
  await page.getByRole('button', { name: 'Mua ngay' }).click();
  await page.waitForURL(`**/checkout?books=${fixtureBook.id}&quantity=2`);
  await page.locator('.checkout-items').getByText(titleForPurchase, { exact: true }).waitFor();
  assert.match(await page.locator('.checkout-order-column').innerText(), /2 cuốn/);

  const voucherIds = (await db.query(`
    INSERT INTO promotions(code,name,description,discount_type,discount_value,minimum_order_amount,scope,start_at,end_at,is_active)
    SELECT 'VERSIONA' || n, 'Ưu đãi đọc sách ' || n, '', 'fixed', 30000,
      CASE WHEN n=2 THEN 5000000 ELSE 10000 END, 'order', NOW()-INTERVAL '1 day',
      CASE WHEN n=6 THEN NOW()-INTERVAL '1 hour' ELSE NOW()+INTERVAL '1 day' END, TRUE
    FROM generate_series(1,6) n RETURNING id`)).rows.map(row => row.id);
  await db.query('INSERT INTO user_vouchers(user_id,promotion_id) SELECT $1,unnest($2::int[])', [shopper.id, voucherIds]);
  await page.reload();
  await page.getByRole('button', { name: /Chọn mã|Chọn voucher/ }).click();
  const voucherPicker = page.getByRole('dialog', { name: 'Chọn voucher' });
  await voucherPicker.getByRole('radio', { name: /VERSIONA2/ }).waitFor();
  assert(await voucherPicker.getByRole('radio', { name: /VERSIONA2/ }).isDisabled());
  await page.screenshot({ path: path.join(output, 'local-checkout-voucher.png') });
  await voucherPicker.getByLabel('Nhập mã voucher').fill('INVALID-QA');
  await voucherPicker.getByRole('button', { name: 'Áp dụng voucher' }).click();
  await voucherPicker.getByRole('alert').waitFor();
  await page.screenshot({ path: path.join(output, 'local-checkout-voucher-error.png') });
  await voucherPicker.getByRole('radio', { name: /VERSIONA1/ }).check();
  await voucherPicker.getByRole('button', { name: 'Áp dụng voucher' }).click();
  await voucherPicker.waitFor({ state: 'hidden' });
  await page.getByText('VERSIONA1', { exact: false }).first().waitFor();

  const reviewFixture = await db.query(`
    INSERT INTO orders(user_id,customer_name,phone,address,note,total,gross_subtotal,total_discount,promotion_discount_amount,vip_discount_amount,status,payment_method)
    VALUES($1,'Bạn đọc QA','0901111111','24 Đường Kiểm Thử','',370000,400000,30000,30000,0,'completed','cod') RETURNING id`, [shopper.id]);
  const reviewOrderId = reviewFixture.rows[0].id;
  await db.query(`
    INSERT INTO order_items(order_id,book_id,title,price,quantity,gross_line_total,discount_amount,net_line_total,promotion_discount_amount,vip_discount_amount)
    SELECT $1,b.id,b.title,100000,1,100000,7500,92500,7500,0
    FROM (SELECT * FROM books WHERE is_active AND stock>0 ORDER BY id LIMIT 4) b`, [reviewOrderId]);
  await db.query(`
    INSERT INTO order_promotions(order_id,promotion_id,code_snapshot,name_snapshot,discount_type_snapshot,discount_value_snapshot,minimum_order_amount_snapshot,scope_snapshot,eligible_amount,discount_amount)
    VALUES($1,$2,'VERSIONA1','Ưu đãi đọc sách 1','fixed',30000,10000,'order',400000,30000)`, [reviewOrderId, voucherIds[0]]);
  await db.query('INSERT INTO promotion_usages(promotion_id,user_id,order_id) VALUES($1,$2,$3)', [voucherIds[0], shopper.id, reviewOrderId]);
  await db.query(`
    INSERT INTO shipments(order_id,provider,tracking_code,status) VALUES($1,'mock','VERSIONA-QA','IN_TRANSIT')`, [pendingId]);

  await page.goto(`${web}/account/vouchers`);
  await page.getByText('1–4 trong 5 voucher', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-wallet-saved.png') });
  await page.getByRole('link', { name: 'Trang 2', exact: true }).click();
  await page.getByText('5–5 trong 5 voucher', { exact: true }).waitFor();
  await page.getByRole('link', { name: 'Điều kiện' }).click();
  await page.getByText('Mã ưu đãi', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-voucher-conditions.png') });
  await page.getByRole('link', { name: 'Về ví voucher' }).click();
  await page.getByRole('link', { name: /Hết hiệu lực/ }).click();
  await page.getByText('VERSIONA6', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-wallet-inactive.png') });
  await page.getByRole('link', { name: /Đã sử dụng/ }).click();
  const used = page.locator('.version-a-wallet-ticket').filter({ hasText: 'VERSIONA1' });
  await used.waitFor();
  await page.screenshot({ path: path.join(output, 'local-wallet-used.png') });
  await used.getByRole('link', { name: `Đơn #${reviewOrderId}` }).click();
  await page.getByRole('heading', { name: `Đơn #${reviewOrderId}`, exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-order-detail.png') });
  await page.getByRole('button', { name: 'Đánh giá sách', exact: true }).click();
  await page.getByRole('heading', { name: 'Đánh giá sách' }).waitFor();
  assert(await page.getByRole('button', { name: 'Gửi đánh giá' }).isDisabled());
  await page.screenshot({ path: path.join(output, 'local-review-edit.png') });
  await page.getByRole('button', { name: 'Sau', exact: true }).click();
  await page.getByText('4–4 trong 4 cuốn', { exact: true }).waitFor();
  await page.getByRole('radio', { name: '5 sao', exact: true }).click();
  await page.getByLabel('Nhận xét (không bắt buộc)').fill('Một cuốn sách đáng đọc.');
  await page.getByRole('button', { name: 'Gửi đánh giá' }).click();
  await page.getByText('1 / 4 đã đánh giá', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Sửa đánh giá' }).click();
  await page.getByRole('radio', { name: '4 sao', exact: true }).click();
  await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  await page.getByText('Đã sử dụng lượt chỉnh sửa duy nhất.', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-review-readonly.png') });
  await page.goto(`${web}/orders`);
  await page.getByText('Đang vận chuyển', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-orders.png') });

  // These are isolated read-model fixtures. Carrier transition side effects are
  // exercised separately in the shipping HTTP and PostgreSQL suites.
  const shippingStates = [
    ['CREATED', 'Đã tạo vận đơn'],
    ['PICKED_UP', 'Đã bàn giao cho đơn vị vận chuyển'],
    ['IN_TRANSIT', 'Đang vận chuyển'],
    ['OUT_FOR_DELIVERY', 'Đang giao hàng'],
    ['DELIVERY_FAILED', 'Giao chưa thành công'],
    ['RETURNED', 'Đã hoàn hàng'],
    ['DELIVERED', 'Đã giao'],
  ];
  const shipmentId = (await db.query('SELECT id FROM shipments WHERE order_id=$1',[pendingId])).rows[0].id;
  for (const [status, label] of shippingStates) {
    await db.query('UPDATE shipments SET status=$1 WHERE order_id=$2', [status, pendingId]);
    await db.query('INSERT INTO shipment_events(shipment_id,external_event_id,status,occurred_at) VALUES($1,$2,$3,NOW())',[shipmentId,`version-a-${status}`,status]);
    await page.goto(`${web}/orders?orderId=${pendingId}`);
    const shipping = page.getByRole('region', { name: 'Vận chuyển' });
    await shipping.locator('.shipment-status').filter({ hasText: label }).waitFor();
    if (status === 'IN_TRANSIT') {
      await checkViewports(page, 'Order tracking');
      await shipping.getByRole('button', { name: /Xem hành trình/ }).click();
      assert.equal(await shipping.locator('.shipment-timeline li').count(),3);
      await shipping.getByRole('button', { name: /Thu gọn hành trình/ }).click();
    }
    await page.screenshot({ path: path.join(output, `local-shipping-${status.toLowerCase()}.png`) });
  }
  await db.query("UPDATE shipments SET status='IN_TRANSIT' WHERE order_id=$1", [pendingId]);
  await page.route(`**/api/orders/${pendingId}/shipping`, route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'QA unavailable' }) }));
  await page.goto(`${web}/orders?orderId=${pendingId}`);
  await page.getByText('Chưa tải được thông tin vận chuyển. Vui lòng thử cập nhật lại.').waitFor();
  await page.screenshot({ path: path.join(output, 'local-shipping-error.png') });
  await page.unroute(`**/api/orders/${pendingId}/shipping`);
  await db.query('DELETE FROM shipments WHERE order_id=$1',[pendingId]);
  await db.query("UPDATE orders SET status='cancelled',cancel_reason='Đơn hủy trước khi bàn giao cho đơn vị vận chuyển.' WHERE id=$1",[pendingId]);
  await page.goto(`${web}/orders?orderId=${pendingId}`);
  await page.getByRole('heading', { name: 'Đã hủy đơn' }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-shipping-cancelled.png') });

  await page.goto(`${web}/account/refunds`);
  await page.getByText('Chưa có tiền để rút', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-refunds-empty.png') });
  await page.getByRole('link', { name: 'Thêm ngân hàng' }).click();
  await page.getByRole('button', { name: 'Thêm tài khoản' }).click();
  const bankDialog = page.getByRole('region', { name: 'Thông tin ngân hàng' });
  await bankDialog.getByLabel('Ngân hàng', { exact: true }).selectOption('970436');
  await bankDialog.getByLabel('Số tài khoản').fill('123456789');
  await bankDialog.getByLabel('Tên chủ tài khoản').fill('TAI KHOAN QA');
  await bankDialog.getByRole('button', { name: 'Thêm tài khoản' }).click();
  await page.getByText(/TAI KHOAN QA.*Mặc định/).waitFor();
  await page.screenshot({ path: path.join(output, 'local-refunds-banks.png') });
  await db.query('UPDATE refund_wallets SET available_balance=350000 WHERE user_id=$1', [shopper.id]);
  await page.getByRole('link', { name: 'Về ví hoàn tiền' }).click();
  await page.reload();
  await page.getByRole('link', { name: 'Rút tiền', exact: true }).click();
  await page.getByLabel('Số tiền rút').fill('120000');
  await page.screenshot({ path: path.join(output, 'local-refunds-withdraw.png') });
  await page.getByRole('button', { name: 'Gửi yêu cầu' }).click();
  await page.getByText('Đã gửi yêu cầu rút tiền.', { exact: true }).waitFor();
  await page.getByRole('link', { name: 'Về ví hoàn tiền' }).click();
  await page.getByText('1 yêu cầu đang xử lý', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, 'local-refunds.png') });
  await checkViewports(page, 'Refund wallet');

  const guestPage = await guest.newPage();
  await guestPage.setViewportSize({ width: 1440, height: 900 });
  await guestPage.goto(web);
  await guestPage.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  const loginDialog = guestPage.getByRole('dialog', { name: 'Đăng nhập', exact: true });
  await loginDialog.getByLabel('Email').waitFor();
  await guestPage.screenshot({ path: path.join(output, 'local-auth-login.png') });
  await loginDialog.getByRole('button', { name: 'Đăng ký' }).click();
  await guestPage.getByRole('dialog', { name: 'Đăng ký', exact: true }).getByLabel('Họ và tên').waitFor();
  await guestPage.screenshot({ path: path.join(output, 'local-auth-register.png') });
  await guestPage.getByRole('dialog', { name: 'Đăng ký', exact: true }).getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await loginDialog.getByRole('button', { name: 'Quên mật khẩu?' }).click();
  const resetDialog = guestPage.getByRole('dialog', { name: 'Quên mật khẩu?' });
  await resetDialog.getByLabel('Email').fill('reader@example.test');
  await guestPage.screenshot({ path: path.join(output, 'local-auth-reset.png') });
  await resetDialog.getByRole('button', { name: 'Gửi hướng dẫn' }).click();
  await resetDialog.getByRole('alert').waitFor();
  await guestPage.keyboard.press('Escape');
  await resetDialog.waitFor({ state: 'hidden' });

  if (process.env.BLUEBOOK_QA_BOOK_FRAMES === '1') {
    await captureDesignBookFrames(page);
    const editorialScreens = [
      ['/discover', 'Bắt đầu từ một câu hỏi', 'discover'],
      ['/collections/weekend', /Đọc nhẹ.*cuối tuần/, 'weekend'],
      ['/new', 'Sách mới', 'new'],
      ['/bestselling', 'Sách bán chạy', 'bestselling'],
      ['/combos', 'Đọc cùng nhau', 'combos'],
      ['/about', /Một nhà sách/, 'about'],
      ['/category/van-hoc', 'Văn học', 'category-van-hoc'],
      ['/category/tam-ly-ky-nang', 'Tâm lý & kỹ năng', 'category-tam-ly-ky-nang'],
      ['/category/kinh-te-kinh-doanh', 'Kinh tế & kinh doanh', 'category-kinh-te-kinh-doanh'],
      ['/category/giao-duc-ngoai-ngu', 'Giáo dục & ngoại ngữ', 'category-giao-duc-ngoai-ngu'],
      ['/category/khoa-hoc-tri-thuc', 'Khoa học & tri thức', 'category-khoa-hoc-tri-thuc'],
      ['/category/thieu-nhi', 'Thiếu nhi', 'category-thieu-nhi'],
      ['/category/doi-song-nghe-thuat', 'Đời sống & nghệ thuật', 'category-doi-song-nghe-thuat'],
    ];
    for (const [route, heading, image] of editorialScreens) {
      await page.goto(`${web}${route}`);
      await page.getByRole('heading', { name: heading, level: 1 }).waitFor();
      if (image.startsWith('category-') || ['new', 'bestselling', 'weekend', 'about'].includes(image)) {
        await page.locator('.store-editorial-tile, .store-editorial .book-card').first().waitFor();
      }
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(output, `local-${image}.png`) });
    }
    await page.goto(`${web}/discover`);
    await page.getByRole('button', { name: 'Mở thư' }).click();
    const letter = page.getByRole('dialog', { name: 'Gửi bạn đang phân vân,' });
    await letter.getByRole('link', { name: /Đến tiệm Namiya/ }).waitFor();
    await page.screenshot({ path: path.join(output, 'local-letter.png') });
    await page.keyboard.press('Escape');
    await letter.waitFor({ state: 'hidden' });
    await checkViewports(page, 'Discovery');
    await page.goto(`${web}/combos?set=hai-the-gioi`);
    await page.getByRole('button', { name: /Thêm bộ sách vào giỏ/ }).waitFor();
  }
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(assetErrors, []);

  if (process.env.BLUEBOOK_QA_GIFT_FRAMES === '1') await captureGiftFrames();

  const adminPage = await adminContext.newPage();
  await adminPage.goto(`${web}/admin`);
  await adminPage.getByRole('link', { name: 'Tổng quan' }).waitFor();
  await adminPage.screenshot({ path: path.join(output, 'local-admin.png') });
  assert.equal(await adminPage.locator('.site-shell').count(), 0);
  console.log('PASS catalog, wishlist, profile, address book, checkout address picker, Bluk, selective COD checkout, full Bluk checkout, payment polling, notifications, membership, security, buy now, vouchers, refunds, orders, shipping status, reviews, authentication, 9 viewports and admin smoke.');
  if (process.env.BLUEBOOK_QA_BOOK_FRAMES === '1') console.log('PASS 28 detail pages, 28 quick views, 13 editorial routes and discovery letter.');
}

run().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  await browser?.close();
  await Promise.all(children.map(async child => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit');
    child.kill();
    await exited;
  }));
  await db.end();
  if (schemaCreated) await admin.query(`DROP SCHEMA ${schema} CASCADE`);
  await admin.end();
});
