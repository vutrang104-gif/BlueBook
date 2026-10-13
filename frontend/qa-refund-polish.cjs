const {chromium}=require('playwright-core');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const base='http://127.0.0.1:5174';
const output=path.join(__dirname,'qa-artifacts','refund-figma-restore');
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'});
 const context=await browser.newContext();const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const api=async(url,method='GET',data)=>{const r=await context.request.fetch(base+url,{method,data});assert(r.ok(),`${method} ${url}: ${r.status()}`);return r.json()};
 const existing=Boolean(process.env.BLUEBOOK_QA_PASSWORD);
 const email=existing?'qa-payment-browser@bluebook.local':`qa-refund-layout-${Date.now()}@bluebook.local`;
 const password=process.env.BLUEBOOK_QA_PASSWORD || `Qa!7${randomBytes(12).toString('hex')}`;
 const created=[];const checks=[];
 try {
 await api(`/api/auth/${existing?'login':'register'}`,'POST',{email,password,name:'Refund layout QA'});
 const wallet=await api('/api/refunds');const banks=await api('/api/refunds/bank-accounts');
 await page.goto(base+'/account/refunds');await page.locator('.refund-balance-data strong').waitFor();
 assert.equal(await page.locator('.refund-history-list article').count(),wallet.transactions.filter(t=>t.type==='ORDER_REFUND_CREDIT').length);
 assert.equal(await page.locator('.withdrawal-list article').count(),wallet.withdrawals.length);
 assert.equal(await page.locator('.refund-bank-list article').count(),banks.length);
 assert.equal(await page.locator('.refund-balance-data strong').innerText(),new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(wallet.available_balance));
 assert.equal(await page.locator('.refund-reserved b').innerText(),new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(wallet.reserved_balance));
 checks.push('Balance, held balance, refund records, withdrawals and bank state match live API');
 for(const [width,height] of [[1792,1120],[1440,900],[1366,768],[1366,600],[1024,768],[390,844]]) {
 await page.setViewportSize({width,height});await page.screenshot({path:path.join(output,`refund-${width}x${height}.png`),fullPage:true});
 const geometry=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,sections:[...document.querySelectorAll('.refund-columns > section')].map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})}));assert(!geometry.overflow);checks.push({width,height,...geometry});
 }
 await page.setViewportSize({width:1440,height:900});
 assert.equal(await page.locator('.refund-bank-section button.primary-button, .refund-bank-section button.outline-button').count(),1);
 assert.equal(await page.locator('.refund-balance-hero button').count(),1);
 assert.equal(await page.getByRole('tab').count(),0);
 assert(await page.locator('.refund-history-list').isVisible());
 assert(await page.locator('.withdrawal-list').isVisible());
 if(!wallet.withdrawals.length) assert((await page.locator('.withdrawal-list').boundingBox()).height<100);
 checks.push('Original full-width balance and separate refund/bank/withdrawal sections; tabs removed');

 await page.getByRole('button',{name:/Thêm tài khoản/,exact:false}).first().click();await page.getByRole('dialog').waitFor();
 await page.locator('button[form="account-refund-form"]').click();await page.locator('.field-error').first().waitFor();checks.push('Add bank dialog opens; empty submission rejected');
 if(!existing){
 for(let i=0;i<2;i++){
 if(i){await page.getByRole('button',{name:/Thêm tài khoản/}).first().click();}
 await page.locator('.bank-selector-trigger').click();await page.getByRole('option').nth(i).click();
 const inputs=page.locator('.refund-dialog-form input');await inputs.nth(0).fill(`091234567${i}`);await inputs.nth(1).fill('REFUND LAYOUT QA');
 await page.locator('button[form="account-refund-form"]').click();await page.getByRole('dialog').waitFor({state:'detached'});await page.locator('.refund-bank-list article').nth(i).waitFor();
 const updated=await api('/api/refunds/bank-accounts');created.push(updated.find(b=>!created.includes(b.id)).id);
 }
 await Promise.all([
   page.waitForResponse(r=>r.url().endsWith('/api/refunds/bank-accounts') && r.request().method()==='GET'),
   page.locator('.refund-bank-actions button').filter({hasText:'Đặt làm mặc định'}).click()
 ]);
 assert((await api('/api/refunds/bank-accounts')).find(b=>b.id===created[1]).is_default);checks.push('Real bank creation and default account management persist');
 assert(await page.locator('.refund-withdraw-action .primary-button').isDisabled());checks.push('Zero available balance keeps withdrawal disabled with bank present');
 await page.screenshot({path:path.join(output,'refund-populated-bank-1440x900.png'),fullPage:true});
 await page.locator('.refund-bank-list article').last().getByRole('button',{name:'Xóa',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Xóa tài khoản',exact:true}).click();await page.getByRole('dialog').waitFor({state:'detached'});checks.push('Bank deletion confirmation persists');
 }else{await page.keyboard.press('Escape');if(wallet.available_balance&&banks.length){await page.locator('.refund-withdraw-action .primary-button').click();await page.getByRole('dialog').waitFor();await page.locator('input[type="number"]').fill(String(wallet.available_balance+1));assert(await page.locator('button[form="account-refund-form"]').isDisabled());checks.push('Funded withdrawal dialog opens; excessive amount blocked without submitting');await page.keyboard.press('Escape');}}

 const baselineCss=fs.readFileSync(path.join(__dirname,'qa-artifacts','refund-final-layout','account-css-before-restore.txt'),'utf8');
 await page.setViewportSize({width:1440,height:900});
 for(const route of ['membership','security','addresses','vouchers','profile','orders']) {
   await page.goto(base+(route==='orders'?'/orders':'/account/'+route));
   await page.waitForLoadState('networkidle');await page.evaluate(()=>document.fonts.ready);
   const snapshot=()=>page.evaluate(()=>[...document.querySelectorAll('.account-page, .account-page *')].map(n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return [n.tagName,r.x,r.y,r.width,r.height,s.fontSize,s.lineHeight,s.color,s.backgroundColor,s.padding,s.margin,s.borderRadius,s.display];}));
   const after=await snapshot();
   await page.screenshot({path:path.join(output,`regression-${route}.png`),fullPage:true});
   const style=page.locator('style[data-vite-dev-id$="/account-ui.css"]');
   assert.equal(await style.count(),1);
   const current=await style.textContent();await style.evaluate((n,css)=>n.textContent=css,baselineCss);
   assert.deepEqual(await snapshot(),after,`Out-of-scope visual regression: ${route}`);
   await style.evaluate((n,css)=>n.textContent=css,current);
 }
 checks.push('Membership, Security, Address, Voucher, Profile and Orders geometry/styles identical with before/after Account CSS');
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({existing,funded:wallet.available_balance>0,checks,unverified:existing?[]:['Funded withdrawal modal and pending/rejected withdrawal rendering: no funded credentials supplied']},null,2));console.log(JSON.stringify({passed:true,existing,funded:wallet.available_balance>0,output}));
 }finally{for(const id of created){try{await api(`/api/refunds/bank-accounts/${id}`,'DELETE')}catch{}}await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
