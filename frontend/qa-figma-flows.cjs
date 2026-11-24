// Real API and browser checks in a disposable PostgreSQL schema.
const {chromium}=require('playwright-core');
const {spawn}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {Pool}=require('../backend/node_modules/pg');
const dotenv=require('../backend/node_modules/dotenv');
const config=dotenv.parse(fs.readFileSync(path.join(__dirname,'../backend/.env')));
const url=new URL(process.env.TEST_DATABASE_URL||config.DATABASE_URL);
assert(['localhost','127.0.0.1','::1'].includes(url.hostname),'Use a local test database');
if(!process.env.TEST_DATABASE_URL)url.pathname='/bluebook_preview';
const schema='bb_figma_'+randomBytes(6).toString('hex');
const owner=new Pool({connectionString:url.toString()});
url.searchParams.set('options',`-c search_path=${schema}`);
const db=new Pool({connectionString:url.toString()});
const base=process.env.BLUEBOOK_QA_URL||'http://127.0.0.1:5174';
const apiBase='http://127.0.0.1:3001';
const out=path.join(__dirname,'qa-artifacts/figma-flows');
let server,browser,log='';
const results=[];
async function main(){
 fs.mkdirSync(out,{recursive:true});
 fs.rmSync(path.join(out,'failure.json'),{force:true});
 await owner.query(`CREATE SCHEMA ${schema}`);
 server=spawn(process.execPath,['dist/main.js'],{cwd:path.join(__dirname,'../backend'),windowsHide:true,env:{...process.env,...config,DATABASE_URL:url.toString(),PORT:'3001',NODE_ENV:'test',SESSION_SECRET:randomBytes(32).toString('hex'),PAYOS_CLIENT_ID:'',PAYOS_API_KEY:'',PAYOS_CHECKSUM_KEY:''},stdio:['ignore','pipe','pipe']});
 server.stdout.on('data',data=>{log+=data;});server.stderr.on('data',data=>{log+=data;});
 for(let i=0;i<90;i++){try{if((await fetch(apiBase+'/api/health')).ok)break;}catch{}if(i===89)throw Error('Test API did not start: '+log.slice(-1200));await new Promise(resolve=>setTimeout(resolve,500));}
 // A full catalog from actual test DB rows; covers are API supplied, never runtime substitutes.
 await db.query("UPDATE books SET image_url='/assets/alice-cover.png'");
 browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 const context=await browser.newContext({viewport:{width:1122,height:900}});
 await context.route('**/api/**',async route=>{const u=new URL(route.request().url());const response=await route.fetch({url:apiBase+u.pathname+u.search});await route.fulfill({response});});
 const request=async(endpoint,method='GET',data)=>{const response=await context.request.fetch(apiBase+'/api'+endpoint,{method,data});assert(response.ok(),`${method} ${endpoint}: ${response.status()} ${await response.text()}`);return response.status()===204?null:response.json();};
 const user=await request('/auth/register','POST',{name:'Bạn đọc kiểm thử',email:`figma-${randomBytes(6).toString('hex')}@qa.local`,password:'Qa!'+randomBytes(16).toString('hex')});
 await request('/addresses','POST',{recipientName:'Bạn đọc kiểm thử',phone:'0901234567',addressLine:'12 Đường Sách',province:'Hà Nội',ward:'Phường Hoàn Kiếm',district:'',note:'',isDefault:true});
 const books=(await request('/books?limit=8')).items;
 assert(books.length>=2);
 const page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.evaluate(({user,books})=>localStorage.setItem(`bluebook-cart-${user.id}`,JSON.stringify(books.slice(0,2).map(book=>({book,quantity:1})))),{user,books});
 const routes=[['/','home'],['/books','catalog'],[`/books/${books[0].id}`,'detail'],['/cart','cart'],['/checkout','checkout'],['/account/profile','profile'],['/account/addresses','addresses'],['/account/security','security'],['/account/vouchers','vouchers'],['/account/membership','membership'],['/orders','orders'],['/payment/return?orderId=999999','payment-return'],['/payment/cancel?orderId=999999','payment-cancel']];
 for(const width of (process.env.BLUEBOOK_QA_WIDTHS?process.env.BLUEBOOK_QA_WIDTHS.split(',').map(Number):[1122,1440,1024,768,390,360])){
  await page.setViewportSize({width,height:900});
  for(const [route,name] of routes){
   await page.goto(base+route,{waitUntil:'domcontentloaded'});await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(450);
   if(name==='catalog')await page.locator('.bb-book-card').first().waitFor();
   if(name==='detail')await page.locator('.detail-actions').waitFor();
   if(name==='profile')await page.locator('.profile-editor').waitFor();
   if(name==='checkout')await page.locator('.checkout-selected-address').waitFor();
   await page.evaluate(async()=>{await Promise.all(Array.from(document.images).map(img=>{img.loading='eager';return img.decode().catch(()=>{});}));});
   const report=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,broken:Array.from(document.images).filter(img=>img.src.includes('/figma-assets/')&&!img.naturalWidth).map(img=>img.src)}));
   results.push({width,route,...report});await page.screenshot({path:path.join(out,`${name}-${width}.png`),fullPage:true});
   assert(!report.overflow,`${route} overflows at ${width}`);assert.deepEqual(report.broken,[]);
  }
 }
 await page.setViewportSize({width:1122,height:900});
 await page.goto(base+'/account/security');await page.getByRole('button',{name:'Đổi mật khẩu',exact:true}).click();await page.getByRole('dialog').waitFor();await page.getByLabel('Mật khẩu hiện tại',{exact:true}).fill('Wrong-current!12');await page.getByLabel('Mật khẩu mới',{exact:true}).fill('Test-new!123');await page.getByLabel('Xác nhận mật khẩu mới',{exact:true}).fill('Mismatch!123');await page.getByRole('button',{name:'Cập nhật mật khẩu',exact:true}).click();await page.getByRole('alert').filter({hasText:'Mật khẩu xác nhận không khớp'}).waitFor();await page.keyboard.press('Escape');
 await page.goto(`${base}/books/${books[0].id}`);await page.locator('.detail-cover-zoom').click();await page.locator('.book-cover-dialog').waitFor({state:'visible'});await page.keyboard.press('Escape');assert(!await page.locator('.book-cover-dialog').isVisible());
 await page.goto(base+'/cart');await page.locator('.cart-page-row').first().locator('input[type=checkbox]').uncheck();await page.locator('.cart-submit-button').click();await page.waitForURL('**/checkout?books=*');assert.equal(await page.locator('.checkout-items>div').count(),1);
 await page.getByRole('radio',{name:/Thanh toán online qua QR/}).check();assert(await page.getByRole('radio',{name:/Thanh toán online qua QR/}).isChecked());
 await page.getByRole('radio',{name:/Thanh toán khi nhận hàng/}).check();await page.locator('.checkout-cta button').click();await page.waitForURL('**/order/success?orderId=*');await page.getByRole('heading',{name:'Đặt hàng thành công!'}).waitFor();
 const orders=await request('/orders');assert.equal(orders.length,1);assert.equal(orders[0].items.length,1);assert.equal(orders[0].items[0].bookId,books[1].id);
 await page.screenshot({path:path.join(out,'success-1122.png'),fullPage:true});
 assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem(`bluebook-cart-${id}`)||'[]').length,user.id),1);
 await page.goto(base+'/cart');await page.locator('.cart-page-row').first().waitFor();assert.equal(await page.locator('.cart-page-row').count(),1);await page.locator('.cart-delete-button').click();await page.getByRole('dialog').waitFor();await page.getByRole('button',{name:'Giữ lại',exact:true}).click();assert.equal(await page.locator('.cart-page-row').count(),1);await page.locator('.cart-delete-button').click();await page.getByRole('button',{name:'Xóa sách',exact:true}).click();await page.getByRole('heading',{name:'Giỏ hàng của bạn đang trống'}).waitFor();
 assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({results,errors,checks:['real API and isolated database',`${routes.length} routes × ${new Set(results.map(result=>result.width)).size} widths`,'native cover modal + Escape','selected checkout excludes other books','COD order and server confirmation','unselected cart retained','remove confirmation cancel + accept']},null,2));
 console.log(JSON.stringify({screenshots:results.length+1,errors,checks:'PASS'},null,2));
}
main().catch(error=>{fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:error.stack,results},null,2));console.error(error);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server&&server.exitCode===null){server.kill();await new Promise(resolve=>server.once('exit',resolve));}fs.writeFileSync(path.join(out,'api.log'),log);await db.end();await owner.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);await owner.end();});
