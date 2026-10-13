// Browser QA against the real API in a disposable local PostgreSQL schema.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const {Pool}=require('../backend/node_modules/pg');
const dotenv=require('../backend/node_modules/dotenv');
const base=process.env.BLUEBOOK_QA_URL||'http://127.0.0.1:5173',apiBase='http://127.0.0.1:3005';
const out=path.join(__dirname,'../.tmp/campaign-phase2c-home');
const env=dotenv.parse(fs.readFileSync(path.join(__dirname,'../backend/.env')));
const dbUrl=new URL(process.env.TEST_DATABASE_URL||env.DATABASE_URL);
assert(['localhost','127.0.0.1','::1'].includes(dbUrl.hostname),'QA requires a local database');
const schema=`bb_campaign_ui_${randomBytes(8).toString('hex')}`;
const owner=new Pool({connectionString:dbUrl.toString()});
dbUrl.searchParams.set('options',`-c search_path=${schema}`);
const db=new Pool({connectionString:dbUrl.toString()});
let server,browser,lastPage,log='';const checks=[];
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
  fs.mkdirSync(out,{recursive:true});await owner.query(`CREATE SCHEMA ${schema}`);
  server=spawn(process.execPath,['dist/main.js'],{cwd:path.join(__dirname,'../backend'),windowsHide:true,
    env:{...process.env,...env,NODE_ENV:'test',DATABASE_URL:dbUrl.toString(),PORT:'3005',SESSION_SECRET:randomBytes(32).toString('hex'),PAYOS_CLIENT_ID:'',PAYOS_API_KEY:'',PAYOS_CHECKSUM_KEY:''},stdio:['ignore','pipe','pipe']});
  server.stdout.on('data',data=>{log+=data;});server.stderr.on('data',data=>{log+=data;});
  for(let i=0;i<100;i++){
    if(server.exitCode!==null)throw new Error('QA API stopped: '+log.slice(-3000));
    try{if((await fetch(`${apiBase}/api/health`)).ok)break;}catch{}
    if(i===99)throw new Error('QA API startup timeout');await sleep(300);
  }
  browser=await chromium.launch({headless:true,executablePath:'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'});
  const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
  const writes=[],requests=[],errors=[];
  const routeApi = async route=>{
    const url=new URL(route.request().url());
    const response=await route.fetch({url:`${apiBase}${url.pathname}${url.search}`});await route.fulfill({response});
  };
  await context.route('**/api/**',routeApi);
  const api=async(url,method='GET',data)=>{
    const response=await context.request.fetch(`${apiBase}/api${url}`,{method,data});
    assert(response.ok(),`${method} ${url}: ${response.status()} ${await response.text()}`);return response.json();
  };
  await api('/auth/register','POST',{name:'Campaign QA Admin',email:`campaign-${randomBytes(6).toString('hex')}@qa.local`,password:`Qa!${randomBytes(12).toString('hex')}`});
  const user=await api('/auth/me');await db.query("UPDATE users SET role='admin' WHERE id=$1",[user.id]);
  const category=(await db.query('SELECT id FROM categories WHERE is_active=TRUE ORDER BY id LIMIT 1')).rows[0];
  const alice=(await db.query(`INSERT INTO books(title,author,description,price,stock,category_id,image_url,release_status,release_at)
    VALUES($1,'Lewis Carroll','Alice follows a white rabbit into Wonderland.',125000,15,$2,'/assets/alice-cover.png','scheduled',NOW()+INTERVAL '10 days') RETURNING id`,
    ["Alice's Adventures in Wonderland",category.id])).rows[0];
  const author=(await db.query("INSERT INTO authors(name,normalized_name,slug) VALUES('Lewis Carroll','lewis carroll','qa-lewis-carroll') RETURNING id")).rows[0];
  await db.query('INSERT INTO book_authors(book_id,author_id) VALUES($1,$2)',[alice.id,author.id]);
  await db.query('INSERT INTO book_images(book_id,url,sort_order) VALUES($1,$2,0)',[alice.id,'/assets/alice-cover.png']);
  const publicContext=await browser.newContext({viewport:{width:1440,height:1000}});
  let placementError=false,malformed=false,delay=false,unknownCreative=false;
  let placementRequests=0;
  await publicContext.route('**/api/**',async route=>{
    const url=new URL(route.request().url()),method=route.request().method();
    requests.push({path:url.pathname,method});
    if(['POST','PATCH','DELETE'].includes(method))writes.push({path:url.pathname,method});
    if(route.request().url().includes('/campaigns/placements/HOME_CINEMATIC')) {
      placementRequests++;
      if(delay){await sleep(1800)}
      if(placementError){placementError=false;return route.fulfill({status:503,json:{message:'QA unavailable'}})}
      if(malformed){malformed=false;return route.fulfill({status:200,json:{type:'PRODUCT_LAUNCH',creativeKey:'ALICE_CINEMATIC',book:null}})}
      if(unknownCreative){const response=await route.fetch({url:`${apiBase}${url.pathname}${url.search}`});
        return route.fulfill({status:200,json:{...await response.json(),creativeKey:'UNKNOWN_CREATIVE'}});}
    }
    return routeApi(route);
  });
  const page=lastPage=await publicContext.newPage();page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(60000);
  page.on('pageerror',error=>errors.push(error.message));
  const publicApi=async(url,method='GET',data)=>{
    const response=await publicContext.request.fetch(`${apiBase}/api${url}`,{method,data});
    assert(response.ok(),`${method} ${url}: ${response.status()} ${await response.text()}`);return response.json();
  };
  const shot=async name=>page.screenshot({path:path.join(out,`${name}.png`)});
  const mode=async value=>page.locator(`.cinematic-home[data-campaign-mode="${value}"]`).waitFor();
  const baseline=async()=>{
    await mode('baseline');await page.locator('.cinematic-home:not([data-placement-status="loading"])').waitFor();
    assert.equal(await page.locator('.scene-two,.scene-three,.alice-book').count(),0);
    assert.equal(await page.locator('.cinematic-home').getAttribute('data-cinematic-state'),'0');
    assert.equal(await page.locator('.cinematic-home').getAttribute('data-cinematic-active'),'false');
    assert.equal(await page.locator('.site-header.header-on-paper').count(),0);
    assert.equal(await page.locator('.site-header').evaluate(el=>getComputedStyle(el).getPropertyValue('--cinematic-header-bg').trim()),'');
    await sleep(350); // Allow the existing palette transition to settle before visual capture.
    await page.getByRole('button',{name:'Khám phá tủ sách',exact:true}).waitFor();
  };
  const refresh=async()=>{
    const response=page.waitForResponse(response=>response.url().includes('/campaigns/placements/HOME_CINEMATIC'));
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await response;
  };
  const home=async()=>{await page.goto(base);await page.locator('.cinematic-home:not([data-placement-status="loading"])').waitFor()};
  const story=async()=>{
    await mode('alice');await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    await sleep(400);
    await page.locator('.cinematic-home[data-cinematic-active="true"]').waitFor();
    await page.locator('.cinematic-home[data-cinematic-state="0"],.cinematic-home[data-cinematic-state="1"],.cinematic-home[data-cinematic-state="2"]').waitFor();
    const state=Number(await page.locator('.cinematic-home').getAttribute('data-cinematic-state'));
    if(state===0){await page.keyboard.press('ArrowDown');await page.locator('.cinematic-home[data-cinematic-state="1"]').waitFor()}
    if(state<2){await page.keyboard.press('ArrowDown');await page.locator('.cinematic-home[data-cinematic-state="2"]').waitFor()}
  };
  const geometry=()=>page.locator('.site-header').evaluate(header=>{
    const bounds=selector=>{const r=header.querySelector(selector).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}};
    return {inner:bounds('.header-inner'),brand:bounds('.brand'),nav:bounds('nav'),actions:bounds('.header-actions')};
  });
  const campaign=async(fields={})=>api('/admin/campaigns','POST',{
    code:`HOME_QA_${randomBytes(4).toString('hex')}`,name:'Alice real edition QA',type:'PRODUCT_LAUNCH',placement:'HOME_CINEMATIC',
    startAt:new Date().toISOString(),endAt:new Date(Date.now()+3600000).toISOString(),
    bookId:alice.id,creativeKey:'ALICE_CINEMATIC',reminderEnabled:true,...fields});
  const publish=record=>api(`/admin/campaigns/${record.id}/publish`,'POST');
  const snapshot=async()=>({book:(await db.query('SELECT * FROM books WHERE id=$1',[alice.id])).rows,
    reminders:(await db.query('SELECT * FROM product_release_reminders ORDER BY id')).rows,
    notifications:(await db.query('SELECT * FROM notifications ORDER BY id')).rows});

  delay=true;await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.locator('.cinematic-home[data-placement-status="loading"]').waitFor();
  assert.equal(await page.locator('.scene-two,.scene-three').count(),0);
  delay=false;
  await baseline();await sleep(800);await shot('desktop-no-campaign');
  const headerGeometry=await geometry();
  await page.getByRole('button',{name:'Khám phá tủ sách',exact:true}).click();
  await page.waitForFunction(()=>window.scrollY>innerHeight*.7);
  await page.locator('#books .book-grid').waitFor();
  await home();await baseline();checks.push('No campaign: stable BlueBook hero, native scrolling, existing catalog/recommendations/promotions');
  placementError=true;await refresh();await baseline();assert.equal(await page.locator('.cinematic-home').getAttribute('data-placement-status'),'error');
  malformed=true;await refresh();await baseline();checks.push('API error and malformed Book payload fall back without Alice DOM/crash');
  const draft=await campaign();await refresh();await baseline();
  const scheduled=await campaign({startAt:new Date(Date.now()+7200000).toISOString(),endAt:new Date(Date.now()+10800000).toISOString()});
  await publish(scheduled);await refresh();await baseline();await api(`/admin/campaigns/${scheduled.id}/archive`,'POST');
  await publish(draft);await refresh();await mode('alice');
  unknownCreative=true;await refresh();await baseline();
  assert.equal(await page.locator('.scene-two,.scene-three').count(),0);
  unknownCreative=false;await refresh();await mode('alice');
  checks.push('Unknown renderer key falls back to baseline without Alice DOM, palettes or page errors; known key restores existing renderer');
  await shot('desktop-active-state0');
  await page.getByRole('button',{name:'Xem chiến dịch mới',exact:true}).click();
  await page.locator('.cinematic-home[data-cinematic-state="1"]').waitFor();await sleep(350);
  assert.deepEqual(await geometry(),headerGeometry);
  const dark=await page.locator('.site-header').evaluate(el=>getComputedStyle(el).getPropertyValue('--cinematic-header-bg').trim());
  assert.equal(dark,'rgba(7, 22, 43, .72)');await shot('desktop-active-state1');
  await page.keyboard.press('ArrowDown');await page.locator('.cinematic-home[data-cinematic-state="2"]').waitFor();await sleep(350);
  assert.deepEqual(await geometry(),headerGeometry);
  const paper=await page.locator('.site-header').evaluate(el=>getComputedStyle(el).getPropertyValue('--cinematic-header-bg').trim());
  assert.equal(paper,'rgba(244, 235, 217, .88)');
  await page.getByRole('button',{name:'Nhắc tôi khi mở bán',exact:true}).waitFor();
  assert.equal(await page.locator('.story-actions a').getAttribute('href'),`/books/${alice.id}`);
  await shot('desktop-upcoming-alice');checks.push('DRAFT/SCHEDULED baseline; publish on open Home enables 0 → 1 → 2; Header geometry and both palettes unchanged');

  await page.getByRole('button',{name:'Nhắc tôi khi mở bán',exact:true}).click();
  const login=page.getByRole('dialog',{name:'Tài khoản'});await login.waitFor();
  await login.getByRole('button',{name:'Đăng ký',exact:true}).click();
  await login.getByLabel('Họ và tên').fill('Alice Reader QA');
  await login.getByLabel('Email',{exact:true}).fill(`reader-${randomBytes(5).toString('hex')}@qa.local`);
  const password=`Qa!${randomBytes(10).toString('hex')}`;
  await login.getByLabel('Mật khẩu',{exact:true}).fill(password);await login.getByLabel('Nhập lại mật khẩu',{exact:true}).fill(password);
  await login.getByRole('button',{name:'Tạo tài khoản',exact:true}).click();await login.waitFor({state:'hidden'});
  const reminder=page.getByRole('button',{name:'Nhắc tôi khi mở bán',exact:true});await reminder.waitFor();await page.waitForFunction(()=>!document.querySelector('.cinematic-reminder button')?.disabled);
  const reminderWrites=writes.filter(write=>write.path.endsWith('/release-reminder')&&write.method==='POST').length;
  await reminder.evaluate(button=>{button.click();button.click()});
  const subscribed=page.getByRole('button',{name:'✓ Đã bật nhắc nhở',exact:true});await subscribed.waitFor();
  assert.equal((await publicApi(`/books/${alice.id}/release-reminder`)).subscribed,true);
  assert.equal(writes.filter(write=>write.path.endsWith('/release-reminder')&&write.method==='POST').length,reminderWrites+1);
  assert.equal((await db.query('SELECT COUNT(*)::int n FROM product_release_reminders WHERE book_id=$1',[alice.id])).rows[0].n,1);
  await subscribed.click();await reminder.waitFor();assert.equal((await publicApi(`/books/${alice.id}/release-reminder`)).subscribed,false);
  await reminder.click();await subscribed.waitFor();await shot('desktop-already-reminded');
  await page.reload();await story();await subscribed.waitFor();checks.push('Existing login/register, reminder GET/POST/DELETE; server state survives refresh; double click dedupes');

  const beforeEnd=await snapshot();
  const adminPage=await context.newPage();await adminPage.goto(`${base}/admin/campaigns/${draft.id}`);
  await adminPage.getByRole('button',{name:'Kết thúc sớm',exact:true}).click();
  const end=adminPage.getByRole('dialog',{name:'Kết thúc chiến dịch sớm?'});
  await end.getByRole('button',{name:'Kết thúc chiến dịch',exact:true}).click();await end.waitFor({state:'hidden'});
  await adminPage.locator('.bo-status').getByText('Đã kết thúc',{exact:true}).waitFor();
  await refresh();await baseline();await shot('desktop-after-end-early');
  assert.deepEqual(await snapshot(),beforeEnd);assert.equal(await publicApi('/campaigns/placements/HOME_CINEMATIC'),null);
  await page.mouse.wheel(0,650);await page.waitForFunction(()=>scrollY>100);
  await home();await baseline();assert.equal(await page.locator('.site-header .header-actions button[aria-label="Giỏ hàng"]').count(),1);
  const second=await campaign();await publish(second);await refresh();await story();
  const beforeCancel=await snapshot();await api(`/admin/campaigns/${second.id}/cancel`,'POST');await refresh();await baseline();
  assert.deepEqual(await snapshot(),beforeCancel);assert.equal((await api(`/admin/campaigns/${second.id}`)).effectiveStatus,'CANCELLED');
  await api(`/admin/campaigns/${second.id}/archive`,'POST');await refresh();await baseline();checks.push('Admin End Early and Cancel remove Alice from state 2 without restart; Book/reminders/notifications preserved; scroll/Header reset; archived baseline');

  const third=await campaign({reminderEnabled:false});await publish(third);await refresh();await story();
  assert.equal(await page.locator('.story-actions button').count(),0);assert.equal(await page.locator('.story-actions a').textContent(),'Xem chi tiết');
  await api(`/admin/campaigns/${third.id}/cancel`,'POST');
  const fourth=await campaign();await publish(fourth);await refresh();await home();await story();
  await db.query("UPDATE books SET release_at=NOW()-INTERVAL '1 second' WHERE id=$1",[alice.id]);
  // Run the existing scheduler against the same disposable schema, as the production minute job does.
  require('../backend/node_modules/ts-node').register({project:path.join(__dirname,'../backend/tsconfig.json')});
  require('../backend/node_modules/reflect-metadata');
  const {NotificationsService}=require('../backend/src/modules/notifications/notifications.service.ts');
  await new NotificationsService(db).releaseDue();await refresh();
  await page.locator('.story-actions').getByRole('link',{name:'Mua ngay',exact:true}).waitFor();await shot('desktop-on-sale-alice');
  assert.equal((await publicApi('/campaigns/placements/HOME_CINEMATIC')).id,fourth.id);
  assert.equal((await db.query("SELECT COUNT(*)::int n FROM notifications WHERE type='PRODUCT_RELEASED' AND metadata->>'bookId'=$1",[String(alice.id)])).rows[0].n,1);
  await page.locator('.story-actions').getByRole('link',{name:'Mua ngay',exact:true}).click();await page.waitForURL(`**/books/${alice.id}`);
  await page.getByRole('heading',{name:"Alice's Adventures in Wonderland",exact:true}).waitFor();
  await home();await story();await db.query('UPDATE books SET stock=0 WHERE id=$1',[alice.id]);await refresh();
  await page.getByText('Tạm hết hàng',{exact:true}).waitFor();assert.equal(await page.locator('.story-actions').getByRole('link',{name:'Mua ngay',exact:true}).count(),0);
  await shot('desktop-out-of-stock');checks.push('Reminder disabled shows detail only; existing release job changes same campaign to purchase; CTA navigates real Book; out of stock never says buy');

  for(const change of ["UPDATE books SET release_status='cancelled' WHERE id=$1",'UPDATE books SET is_active=FALSE WHERE id=$1']) {
    await db.query(change,[alice.id]);await refresh();await baseline();assert.equal(await publicApi('/campaigns/placements/HOME_CINEMATIC'),null);
    await db.query("UPDATE books SET release_status='on_sale',is_active=TRUE WHERE id=$1",[alice.id]);await refresh();await mode('alice');
  }
  await db.query('UPDATE categories SET is_active=FALSE WHERE id=$1',[category.id]);await refresh();await baseline();
  await db.query('UPDATE categories SET is_active=TRUE WHERE id=$1',[category.id]);await refresh();await mode('alice');
  checks.push('Server suppresses cancelled/inactive Book and inactive category; re-fetch returns safe baseline');
  await page.setViewportSize({width:390,height:844});await page.reload();await story();await shot('mobile-active-alice');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.emulateMedia({reducedMotion:'reduce'});await page.reload();await mode('alice');
  await page.locator('.scene-three').scrollIntoViewIfNeeded();await shot('reduced-active-alice');
  assert.equal(await page.locator('.scene-three').count(),1);
  await api(`/admin/campaigns/${fourth.id}/end`,'POST');await refresh();await baseline();
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await shot('reduced-baseline');
  assert(await page.evaluate(()=>document.querySelector('.cinematic-home').getBoundingClientRect().height<innerHeight*1.5));
  await page.emulateMedia({reducedMotion:'no-preference'});await page.reload();await baseline();await shot('mobile-baseline');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));checks.push('Mobile and reduced motion both obey campaign gate; baseline has one hero without blank Alice sections');

  await page.setViewportSize({width:1440,height:1000});
  const expiring=await campaign({reminderEnabled:false,endAt:new Date(Date.now()+6000).toISOString()});await publish(expiring);await home();await story();
  await baseline();assert.equal((await api(`/admin/campaigns/${expiring.id}`)).effectiveStatus,'ENDED');
  await page.goto(`${base}/rewards`);await page.getByRole('heading',{name:'Điểm danh hằng ngày',exact:true}).waitFor();
  await page.goto(`${base}/notifications`);await page.getByRole('heading',{name:'Thông báo',exact:true}).waitFor();
  await page.goto(`${base}/cart`);await page.getByRole('heading',{name:/Giỏ hàng/}).waitFor();
  assert.equal(await page.locator('.site-header.header-on-paper').count(),0);
  assert.equal(writes.filter(write=>write.path==='/api/orders').length,0);
  assert.deepEqual(errors,[]);checks.push('EndAt schedules server refresh; route unmount cleans cinematic; Rewards/notifications/cart remain available; no browser errors');
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({passed:checks.length,checks,headerGeometry,dark,paper,placementRequests},null,2));
  console.log(JSON.stringify({passed:checks.length,checks,screenshots:out},null,2));
})().catch(async error=>{console.error(error);if(lastPage){console.error('Cinematic:',await lastPage.evaluate(()=>{const el=document.querySelector('.cinematic-home');return{scrollY,top:el?.offsetTop,rect:el?.getBoundingClientRect().top,dataset:{...el?.dataset},bodyOverflow:document.body.style.overflow}}));console.error('UI alerts:',await lastPage.locator('[role=alert]').allTextContents());await lastPage.screenshot({path:path.join(out,'failure.png')})}process.exitCode=1}).finally(async()=>{
  if(browser)await browser.close();if(server&&server.exitCode===null){server.kill();await new Promise(resolve=>server.once('exit',resolve))}
  fs.writeFileSync(path.join(out,'api.log'),log);await db.end();await owner.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);await owner.end();
});
