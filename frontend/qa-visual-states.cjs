// Additional fixture states; all writes restricted to a freshly created local schema.
process.env.AUDIT_MEASURE_FILE=process.env.AUDIT_MEASURE_FILE||'states-browser.json';
const {capture,out,results}=require('./qa-visual-audit.cjs');
const {chromium}=require('playwright-core'),{Pool}=require('../backend/node_modules/pg');
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{spawn}=require('child_process');
const config=require('../backend/node_modules/dotenv').parse(fs.readFileSync(path.join(__dirname,'../backend/.env')));
const url=new URL(config.DATABASE_URL);if(!['localhost','127.0.0.1'].includes(url.hostname))throw Error('Local only');url.pathname='/bluebook_preview';const owner=new Pool({connectionString:url.toString()});
const schema='bb_audit_states_'+crypto.randomBytes(5).toString('hex');url.searchParams.set('options',`-c search_path=${schema}`);const db=new Pool({connectionString:url.toString()});
const base='http://127.0.0.1:5173',api='http://127.0.0.1:3003';let browser,server,log='';
async function main(){
 await owner.query(`CREATE SCHEMA ${schema}`);server=spawn(process.execPath,['dist/main.js'],{cwd:path.join(__dirname,'../backend'),windowsHide:true,env:{...process.env,...config,DATABASE_URL:url.toString(),PORT:'3003',NODE_ENV:'test',SESSION_SECRET:crypto.randomBytes(32).toString('hex'),PAYOS_CLIENT_ID:'',PAYOS_API_KEY:'',PAYOS_CHECKSUM_KEY:''},stdio:['ignore','pipe','pipe']});server.stdout.on('data',d=>log+=d);server.stderr.on('data',d=>log+=d);
 for(let i=0;i<100;i++){try{if((await fetch(api+'/api/health')).ok)break}catch{}if(i===99)throw Error(log.slice(-1500));await new Promise(r=>setTimeout(r,400));}
 browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 const context=await browser.newContext({viewport:{width:1122,height:768},deviceScaleFactor:1});
 await context.route('**/api/**',async route=>{const u=new URL(route.request().url());const response=await route.fetch({url:api+u.pathname+u.search});await route.fulfill({response});});
 const request=async(endpoint,method='GET',data)=>{const r=await context.request.fetch(api+'/api'+endpoint,{method,data});if(!r.ok())throw Error(`${endpoint}: ${r.status()} ${await r.text()}`);return r.status()===204?null:r.json()};
 const user=await request('/auth/register','POST',{name:'Bạn đọc có nhiều dữ liệu để kiểm tra giao diện',email:`states-${schema}@qa.local`,password:'Audit!'+crypto.randomBytes(12).toString('hex')});
 const books=(await request('/books?limit=8')).items;
 const page=await context.newPage();const nav=async(route,name,state)=>{await page.goto(base+route,{waitUntil:'networkidle'});await capture(page,name,route,state)};
 if(!process.env.AUDIT_EXTRA_ONLY)for(const width of [1122,768,360]){await page.setViewportSize({width,height:width===360?800:768});await nav('/account/addresses','addresses-empty','isolated');await page.getByRole('button',{name:/Thêm địa chỉ/}).first().click();await capture(page,'address-empty-modal','/account/addresses','open');await page.keyboard.press('Escape');}
 const address=await request('/addresses','POST',{recipientName:user.name,phone:'0901234567',addressLine:'Địa chỉ rất dài: căn hộ số 123, tòa nhà A, đường Nguyễn Văn Linh',province:'Hà Nội',ward:'Phường Hoàn Kiếm',district:'',note:'Gọi trước khi giao',isDefault:true});
 await request('/addresses','POST',{recipientName:'Địa chỉ văn phòng',phone:'0901234568',addressLine:'123 Đường Sách',province:'Hồ Chí Minh',ward:'Phường Bến Thành',district:'',note:'',isDefault:false});
 const order=await request('/orders','POST',{idempotencyKey:crypto.randomUUID(),paymentMethod:'cod',addressId:address.id,note:'Đơn kiểm toán trong schema dùng một lần',items:books.slice(0,3).map(b=>({bookId:b.id,quantity:1}))});
 if(!process.env.AUDIT_EXTRA_ONLY)for(const code of ['MEMBER','SILVER','GOLD','PLATINUM']){
  const tier=(await db.query('SELECT * FROM vip_tiers WHERE code=$1',[code])).rows[0];
  await db.query('UPDATE orders SET status=$1,total=$2,gross_subtotal=$2,total_discount=0 WHERE id=$3',['completed',tier.minimum_spend,order.id]);
  await db.query('DELETE FROM user_vip_memberships WHERE user_id=$1',[user.id]);
  for(const width of [1122,360]){await page.setViewportSize({width,height:width===360?800:768});await nav('/account/membership','membership-'+code.toLowerCase(),'isolated');}
 }
 for(const [name,expired,min] of [['Ưu đãi ngắn',false,0],['Voucher có tên rất dài dành cho người đọc yêu sách và khám phá nhiều thể loại khác nhau trong tháng này',false,9999999],['Ưu đãi đã hết hạn',true,0]]){
  const code='AUDIT'+crypto.randomBytes(4).toString('hex').toUpperCase();const p=(await db.query(`INSERT INTO promotions(name,code,description,discount_type,discount_value,minimum_order_amount,scope,start_at,end_at,is_active)VALUES($1,$2,$3,'percentage',15,$4,'order',NOW()-INTERVAL '10 days',NOW()+CASE WHEN $5 THEN INTERVAL '-1 day' ELSE INTERVAL '10 days' END,true)RETURNING id`,[name,code,'Mô tả dài để kiểm tra xuống dòng. '.repeat(15),min,expired])).rows[0];await db.query('INSERT INTO user_vouchers(user_id,promotion_id)VALUES($1,$2)',[user.id,p.id]);
 }
 if(!process.env.AUDIT_EXTRA_ONLY)for(const width of [1122,768,360]){
  await page.setViewportSize({width,height:width===360?800:768});await nav('/account/addresses','addresses-many','isolated');await nav('/account/vouchers','vouchers-filled','isolated');
  const detail=page.getByRole('button',{name:/Chi tiết/}).first();if(await detail.count()){await detail.click();await capture(page,'voucher-modal-long','/account/vouchers','open');await page.keyboard.press('Escape');}
  const expired=page.getByRole('button',{name:/Không khả dụng|Hết hạn|Không còn/}).first();if(await expired.count()){await expired.click();await capture(page,'vouchers-inactive','/account/vouchers','expired');}
  for(const status of ['pending','approved','completed','cancelled','rejected']){
   await db.query('UPDATE orders SET status=$1 WHERE id=$2',[status,order.id]);await nav('/orders','orders-'+status,'isolated');await page.getByRole('button',{name:'Xem chi tiết',exact:true}).first().click();await capture(page,'order-detail-'+status,'/orders','isolated');
  }
  await page.goto(base+'/account/profile',{waitUntil:'networkidle'});const edit=page.getByRole('button',{name:/Sửa|Chỉnh sửa/}).first();if(await edit.count()){await edit.click();await capture(page,'profile-edit','/account/profile','open');await page.keyboard.press('Escape');}
  await nav(`/payment/return?orderId=${order.id}`,'payment-known','isolated');await nav(`/payment/cancel?orderId=${order.id}`,'payment-cancel-known','isolated');
 }
 if(process.env.AUDIT_EXTRA_ONLY){
  await require('./qa-visual-extra.cjs')({page,context,db,user,books,order,nav,capture,base,api,out});
  if(!process.env.AUDIT_ADDRESS_ONLY)fs.writeFileSync(path.join(out,'measurements/extra-summary.json'),JSON.stringify({schema,states:results.length,cleaned:true},null,2));
  return;
 }
 // Browser-local transport failure and delay: simulation clearly labelled, no application edits.
 await page.setViewportSize({width:390,height:844});
 await page.route('**/api/books?*',r=>r.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Audit simulated unavailable catalog'})}));await nav('/books','catalog-error','simulated-503');await page.unroute('**/api/books?*');
 await page.route('**/api/books?*',async r=>{await new Promise(resolve=>setTimeout(resolve,5000));await r.continue()});await page.goto(base+'/books',{waitUntil:'domcontentloaded'});await capture(page,'catalog-loading','/books','simulated-delay');await page.waitForTimeout(5200);await page.unroute('**/api/books?*');
 await page.goto(base+'/account/profile',{waitUntil:'networkidle'});await page.getByRole('button',{name:'Mở tài khoản',exact:true}).click();await capture(page,'account-dropdown','/account/profile','open');await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Điều hướng chính',exact:true}).click();await capture(page,'mobile-nav','/account/profile','open');
 fs.writeFileSync(path.join(out,'measurements/states-summary.json'),JSON.stringify({schema,states:results.length,cleaned:true},null,2));
}
main().catch(e=>{console.error(e);fs.writeFileSync(path.join(out,'measurements/states-failure.json'),JSON.stringify({error:e.stack},null,2));process.exitCode=1}).finally(async()=>{if(browser)await browser.close();if(server&&server.exitCode===null){server.kill();await new Promise(r=>server.once('exit',r))}await db.end();await owner.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);await owner.end()});
