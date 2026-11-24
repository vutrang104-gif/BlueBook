// Invoked by qa-visual-states in its own disposable schema.
const fs=require('fs'),path=require('path');
module.exports=async({page,context,db,user,books,order,nav,capture,base,api,out})=>{
 const measures=[];
 await page.setViewportSize({width:1122,height:768});await page.goto(base+'/account/addresses',{waitUntil:'networkidle'});
 measures.push({name:'address',data:await page.evaluate(()=>Array.from(document.querySelectorAll('.address-list article.default,.address-list article.default header,.address-list article.default>p,.address-art')).map(e=>{const s=getComputedStyle(e),before=getComputedStyle(e,'::before');return{cls:e.className,text:e.textContent?.slice(0,100),box:e.getBoundingClientRect().toJSON(),padding:s.padding,position:s.position,grid:s.gridTemplateColumns,before:{position:before.position,width:before.width,background:before.background,zIndex:before.zIndex}}}))});
 if(process.env.AUDIT_ADDRESS_ONLY){fs.writeFileSync(path.join(out,'measurements/address-dom.json'),JSON.stringify(measures[0],null,2));return;}
 for(const width of [1122,768,360]){
  await page.setViewportSize({width,height:width===360?800:768});await page.goto(base+'/account/security',{waitUntil:'networkidle'});await page.getByRole('button',{name:'Đổi mật khẩu',exact:true}).click();await capture(page,'security-probed','/account/security','open');
  measures.push({name:'security',width,data:await page.evaluate(()=>Array.from(document.querySelectorAll('.security-form,.security-form label,.security-form label>span,.security-form input,.account-modal')).map(e=>{const s=getComputedStyle(e);return{text:e.textContent?.slice(0,80),tag:e.tagName,cls:e.className,box:e.getBoundingClientRect().toJSON(),display:s.display,color:s.color,font:s.font,fontSize:s.fontSize,grid:s.gridTemplateColumns,position:s.position,visibility:s.visibility,opacity:s.opacity}}))});await page.keyboard.press('Escape');
  await page.goto(base+'/account/vouchers',{waitUntil:'networkidle'});await page.getByRole('button',{name:'Điều kiện',exact:true}).first().click();await capture(page,'voucher-conditions','/account/vouchers','long-description');await page.keyboard.press('Escape');await page.getByRole('button',{name:/Hết hiệu lực/}).click();await capture(page,'vouchers-expired','/account/vouchers','isolated');
  await db.query("UPDATE orders SET status='pending' WHERE id=$1",[order.id]);await page.goto(base+'/orders',{waitUntil:'networkidle'});await page.getByRole('button',{name:'Hủy đơn',exact:true}).first().click();await capture(page,'cancel-order-modal','/orders','open');await page.keyboard.press('Escape');
  await page.goto(base+'/account/refunds',{waitUntil:'networkidle'});const bank=page.getByRole('button',{name:/Thêm tài khoản/}).first();if(await bank.count()){await bank.click();await capture(page,'refund-bank-modal','/account/refunds','open');await page.keyboard.press('Escape');}
 }
 // Payment UI states backed by isolated SQL records, not a gateway transaction.
 await db.query("UPDATE orders SET status='pending' WHERE id=$1",[order.id]);
 for(const status of ['paid','pending','failed','expired','cancelled']){
  await db.query('UPDATE payments SET status=$1 WHERE order_id=$2',[status,order.id]);
  for(const width of [1122,360]){await page.setViewportSize({width,height:width===360?800:768});await nav(`/payment/${status==='cancelled'?'cancel':'return'}?orderId=${order.id}`,'payment-'+status,'isolated-sql');}
 }
 // Two local covers are fixture data served through the unchanged API.
 await db.query('UPDATE books SET image_url=$1 WHERE id=$2',['/assets/alice-cover.png',books[0].id]);await db.query('INSERT INTO book_images(book_id,url,sort_order)VALUES($1,$2,0),($1,$3,1)',[books[0].id,'/assets/alice-cover.png','/figma-assets/275-4606-IllustrationHero.png']);
 for(const width of [1122,360]){await page.setViewportSize({width,height:width===360?800:768});await nav('/books/'+books[0].id,'detail-multi-image','isolated-fixture');await page.locator('.detail-cover-zoom').click();await capture(page,'cover-modal','/books/'+books[0].id,'open');await page.keyboard.press('Escape');}
 // DOM measurement of overlap at the intermediate desktop breakpoint.
 await page.setViewportSize({width:1024,height:768});await page.goto(base,{waitUntil:'networkidle'});measures.push({name:'home1024',data:await page.evaluate(()=>Object.fromEntries(['.home-upcoming h2','.home-upcoming>img','.approved-hero h1','.approved-hero-art','.approved-trust'].map(s=>[s,document.querySelector(s)?.getBoundingClientRect().toJSON()])))});
 fs.writeFileSync(path.join(out,'measurements/extra-dom.json'),JSON.stringify(measures,null,2));
 // Admin dynamic detail routes use the same isolated account promoted after customer captures.
 await db.query("UPDATE users SET role='admin' WHERE id=$1",[user.id]);
 for(const width of [1440,360]){await page.setViewportSize({width,height:width===360?800:900});for(const [route,name]of [[`/admin/orders/${order.id}`,'admin-order-detail'],[`/admin/users/${user.id}`,'admin-user-detail'],['/admin/campaigns/999999','admin-campaign-invalid']])await nav(route,name,'isolated');}
};
