// Independent read-only visual audit; writes fixtures only to a disposable local schema.
const {chromium}=require('playwright-core');
const {Pool}=require('../backend/node_modules/pg');
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{spawn}=require('child_process');
const config=require('../backend/node_modules/dotenv').parse(fs.readFileSync(path.join(__dirname,'../backend/.env')));
const out=path.join(__dirname,'qa-artifacts/visual-audit');
const base='http://127.0.0.1:5173',api='http://127.0.0.1:3002';
const url=new URL(config.DATABASE_URL);if(!['localhost','127.0.0.1'].includes(url.hostname))throw Error('Local database required');url.pathname='/bluebook_preview';
const owner=new Pool({connectionString:url.toString()});
const schema='bb_audit_'+crypto.randomBytes(6).toString('hex');url.searchParams.set('options',`-c search_path=${schema}`);
const db=new Pool({connectionString:url.toString()});
const sizes=[[1920,1080],[1536,864],[1440,900],[1366,768],[1122,900],[1024,768],[768,1024],[390,844],[360,800]];
const results=[],errors=[];let browser,server,log='';
const selectors=['.site-shell','.site-header','.header-inner','.brand','.brand-logo','.site-header nav','.header-search','.header-actions','.site-page-content','main','.wrap','.approved-home-composition','.approved-hero','.approved-hero h1','.approved-hero-art','.hero-ribbon','.approved-trust','.approved-hero-asides','.home-upcoming','.home-rewards','.approved-categories','.home-category-grid','.home-category','.home-featured-row','.approved-offers','.approved-author','.catalog-hero','.catalog-hero>.wrap','.catalog-hero-copy','.catalog-hero>.wrap>img','.catalog-category-grid','.catalog-category-grid button','.toolbar','.book-grid','.bb-book-card','.book-cover','.book-info','.account-layout','.account-nav','.account-content','.membership-hero','.cart-page-layout','.cart-page-row','.order-summary','.checkout-composition','.checkout-shipping-column','.checkout-order-column','.transaction-result','.approved-footer','.approved-footer>.page-container','.admin-layout','.admin-sidebar','.admin-main','dialog','[role=dialog]'];
async function settle(page){await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(450);await page.evaluate(async()=>{await Promise.all(Array.from(document.images).filter(i=>i.loading!=='lazy'||i.getBoundingClientRect().top<innerHeight).map(i=>i.decode().catch(()=>{})));});}
async function capture(page,name,route,state='default'){
 await settle(page);const size=page.viewportSize(),folder=size.width<=600?'mobile':size.width<=1024?'tablet':'desktop';
 const stem=`${name}-${size.width}x${size.height}-${state}`,file=`${folder}/${stem}.png`;
 const measure=await page.evaluate(selectors=>{
  const pick=e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return {tag:e.tagName,cls:e.className?.baseVal??e.className,text:e.innerText?.slice(0,100),box:{x:b.x,y:b.y,width:b.width,height:b.height},font:s.fontFamily,fontSize:s.fontSize,fontWeight:s.fontWeight,lineHeight:s.lineHeight,letterSpacing:s.letterSpacing,padding:s.padding,margin:s.margin,gap:s.gap,display:s.display,position:s.position,width:s.width,maxWidth:s.maxWidth,minWidth:s.minWidth,grid:s.gridTemplateColumns,overflow:s.overflow,background:s.backgroundColor,backgroundImage:s.backgroundImage,borderRadius:s.borderRadius,transform:s.transform,zoom:s.zoom,objectFit:s.objectFit};};
  const matched={};for(const selector of selectors){const nodes=Array.from(document.querySelectorAll(selector));if(nodes.length)matched[selector]=nodes.slice(0,8).map(pick);}
  return {viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio,visualScale:visualViewport?.scale},scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,stylesheets:Array.from(document.styleSheets).map(s=>s.href||s.ownerNode?.getAttribute('data-vite-dev-id')),matched,brokenImages:Array.from(document.images).filter(i=>i.complete&&!i.naturalWidth).map(i=>({src:i.getAttribute('src'),alt:i.alt})),headings:Array.from(document.querySelectorAll('h1,h2,h3')).map(e=>e.textContent)};
 },selectors);
 fs.mkdirSync(path.join(out,folder),{recursive:true});await page.screenshot({path:path.join(out,file),fullPage:true});await page.screenshot({path:path.join(out,folder,stem+'-viewport.png')});
 results.push({name,route,state,file,...measure});fs.writeFileSync(path.join(out,'measurements',process.env.AUDIT_MEASURE_FILE||'browser.json'),JSON.stringify({results,errors},null,2));console.log(`${stem}: ${measure.scrollWidth}/${size.width}`);
}
async function main(){
 for(const folder of ['desktop','tablet','mobile','comparisons','issues','measurements'])fs.mkdirSync(path.join(out,folder),{recursive:true});
 await owner.query(`CREATE SCHEMA ${schema}`);
 server=spawn(process.execPath,['dist/main.js'],{cwd:path.join(__dirname,'../backend'),windowsHide:true,env:{...process.env,...config,DATABASE_URL:url.toString(),PORT:'3002',NODE_ENV:'test',SESSION_SECRET:crypto.randomBytes(32).toString('hex'),PAYOS_CLIENT_ID:'',PAYOS_API_KEY:'',PAYOS_CHECKSUM_KEY:'',ADMIN_EMAILS:''},stdio:['ignore','pipe','pipe']});
 server.stdout.on('data',d=>log+=d);server.stderr.on('data',d=>log+=d);
 for(let i=0;i<100;i++){try{if((await fetch(api+'/api/health')).ok)break}catch{}if(i===99)throw Error(log.slice(-1500));await new Promise(r=>setTimeout(r,400));}
 browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 const guest=await browser.newContext({viewport:{width:1122,height:900},deviceScaleFactor:1});
 const live=await guest.newPage();live.on('pageerror',e=>errors.push({scope:'live',error:e.message}));
 const liveBooks=await (await fetch(base+'/api/books?limit=8')).json();
 fs.writeFileSync(path.join(out,'measurements/live-catalog.json'),JSON.stringify(liveBooks,null,2));
 for(const [width,height] of sizes){await live.setViewportSize({width,height});for(const [route,name] of [['/','home-live'],['/books','catalog-live'],[`/books/${liveBooks.items[0].id}`,'detail-live']]){await live.goto(base+route,{waitUntil:'networkidle'});await capture(live,name,route,'guest-real-data');}}
 const context=await browser.newContext({viewport:{width:1122,height:900},deviceScaleFactor:1});
 await context.route('**/api/**',async route=>{const u=new URL(route.request().url());const response=await route.fetch({url:api+u.pathname+u.search});await route.fulfill({response});});
 const request=async(endpoint,method='GET',data)=>{const r=await context.request.fetch(api+'/api'+endpoint,{method,data});if(!r.ok())throw Error(`${endpoint}: ${r.status()} ${await r.text()}`);return r.status()===204?null:r.json();};
 const password='Audit!'+crypto.randomBytes(12).toString('hex');
 const user=await request('/auth/register','POST',{name:'Bạn đọc kiểm toán',email:`visual-${schema}@qa.local`,password});
 await request('/addresses','POST',{recipientName:'Bạn đọc kiểm toán',phone:'0901234567',addressLine:'12 Đường Sách, căn hộ 123, tòa nhà dài để kiểm tra cách xuống dòng',province:'Hà Nội',ward:'Phường Hoàn Kiếm',district:'',note:'',isDefault:true});
 const books=(await request('/books?limit=8')).items;
 // Seed stress cases in the isolated schema only; keep existing live imagery untouched.
 await db.query("UPDATE books SET title=$1,author=$2 WHERE id=$3",['Một cuốn sách có tên rất dài dành cho những người muốn khám phá thế giới và xây dựng thói quen đọc mỗi ngày','Tác giả thứ nhất, Tác giả thứ hai, Tác giả thứ ba',books[1].id]);
 await db.query('UPDATE books SET stock=0 WHERE id=$1',[books[2].id]);
 const page=await context.newPage();page.on('pageerror',e=>errors.push({scope:'isolated',error:e.message}));
 await page.goto(base);await page.evaluate(({id,books})=>localStorage.setItem(`bluebook-cart-${id}`,JSON.stringify(books.slice(0,2).map(book=>({book,quantity:1})))),{id:user.id,books});
 const routes=[['/cart','cart'],['/checkout','checkout'],['/account/profile','profile'],['/account/addresses','addresses'],['/account/membership','membership'],['/account/vouchers','vouchers'],['/account/security','security'],['/account/refunds','refunds'],['/orders','orders'],['/notifications','notifications'],['/rewards','rewards'],['/payment/return?orderId=999999','payment-return'],['/payment/cancel?orderId=999999','payment-cancel'],['/order/success?orderId=999999','order-success-invalid']];
 for(const [width,height] of sizes){await page.setViewportSize({width,height});for(const [route,name] of routes){await page.goto(base+route,{waitUntil:'networkidle'});await capture(page,name,route,'isolated');}}
 for(const width of [1122,768,360]){
  await page.setViewportSize({width,height:width===360?800:768});
  for(const [route,name] of [['/books','catalog-stress'],[`/books/${books[1].id}`,'detail-long'],[`/books/${books[2].id}`,'detail-out-of-stock'],['/books?q=nonexistent-audit','catalog-empty']]){await page.goto(base+route,{waitUntil:'networkidle'});await capture(page,name,route,'isolated');}
  await page.goto(base+'/account/security',{waitUntil:'networkidle'});await page.getByRole('button',{name:'Đổi mật khẩu',exact:true}).click();await capture(page,'security-modal','/account/security','open');await page.keyboard.press('Escape');
  await page.goto(base+'/cart',{waitUntil:'networkidle'});await page.locator('.cart-delete-button').first().click();await capture(page,'cart-delete-modal','/cart','open');await page.keyboard.press('Escape');
  await page.goto(base+'/account/addresses',{waitUntil:'networkidle'});const add=page.getByRole('button',{name:/Thêm địa chỉ/}).first();if(await add.count()){await add.click();await capture(page,'address-modal','/account/addresses','open');await page.keyboard.press('Escape');}
 }
 // Create a COD order only in the disposable schema, no payment gateway calls.
 await page.setViewportSize({width:1122,height:900});await page.goto(base+'/checkout',{waitUntil:'networkidle'});await page.getByRole('radio',{name:/Thanh toán khi nhận hàng/}).check();await page.locator('.checkout-cta button').click();await page.waitForURL('**/order/success?orderId=*');
 const successRoute=new URL(page.url()).pathname+new URL(page.url()).search;
 for(const [width,height] of [[1122,900],[768,1024],[360,800]]){await page.setViewportSize({width,height});await page.goto(base+successRoute,{waitUntil:'networkidle'});await capture(page,'order-success',successRoute,'cod-isolated');await page.goto(base+'/orders',{waitUntil:'networkidle'});await capture(page,'orders-filled','/orders','cod-isolated');await page.goto(base+'/cart',{waitUntil:'networkidle'});await capture(page,'cart-empty','/cart','isolated');}
 // Administrator uses a different session and fixture account in the same isolated DB.
 const admin=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1});await admin.route('**/api/**',async route=>{const u=new URL(route.request().url());const response=await route.fetch({url:api+u.pathname+u.search});await route.fulfill({response});});
 const registered=await admin.request.post(api+'/api/auth/register',{data:{name:'Audit Admin',email:`admin-${schema}@qa.local`,password}});const au=await registered.json();await db.query("UPDATE users SET role='admin' WHERE id=$1",[au.id]);
 const ap=await admin.newPage();ap.on('pageerror',e=>errors.push({scope:'admin',error:e.message}));
 const adminRoutes=['','books','authors','categories','inventory','promotions','campaigns','orders','users','reviews','withdrawals','revenue'];
 for(const [width,height] of [[1440,900],[768,1024],[360,800]]){await ap.setViewportSize({width,height});for(const suffix of adminRoutes){const route='/admin'+(suffix?'/'+suffix:'');await ap.goto(base+route,{waitUntil:'networkidle'});await capture(ap,'admin-'+(suffix||'dashboard'),route,'isolated');}}
 fs.writeFileSync(path.join(out,'measurements/run-summary.json'),JSON.stringify({time:new Date().toISOString(),browser:browser.version(),screens:results.length,screenshots:results.length*2,schema,liveSource:'GET only, actual local API 3000',isolatedSource:'API 3002, disposable schema; existing migration fixtures + long title / stock-zero stress fixtures',errors},null,2));
}
module.exports={capture,results,errors,out};
if(require.main===module)main().catch(e=>{console.error(e);fs.mkdirSync(path.join(out,'measurements'),{recursive:true});fs.writeFileSync(path.join(out,'measurements/failure.json'),JSON.stringify({error:e.stack},null,2));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server&&server.exitCode===null){server.kill();await new Promise(r=>server.once('exit',r));}await db.end();await owner.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);await owner.end();});
