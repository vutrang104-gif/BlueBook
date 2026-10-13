// Real HTTP/browser QA against a disposable PostgreSQL schema; no reward fixtures enter the live database.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('../backend/node_modules/pg');
const dotenv = require('../backend/node_modules/dotenv');

const base = process.env.BLUEBOOK_QA_URL || 'http://127.0.0.1:5174';
const apiBase = 'http://127.0.0.1:3003';
const out = path.join(__dirname, 'qa-artifacts', 'atmosphere');
const env = dotenv.parse(fs.readFileSync(path.join(__dirname, '../backend/.env')));
const dbUrl = new URL(process.env.TEST_DATABASE_URL || env.DATABASE_URL);
if (!process.env.TEST_DATABASE_URL && dbUrl.pathname === '/bluebook') dbUrl.pathname = '/bluebook_preview';
assert(['localhost', '127.0.0.1', '::1'].includes(dbUrl.hostname), 'Browser QA requires a local database');
const schema = `bb_rewards_browser_${randomBytes(8).toString('hex')}`;
const admin = new Pool({ connectionString: dbUrl.toString() });
dbUrl.searchParams.set('options', `-c search_path=${schema}`);
const db = new Pool({ connectionString: dbUrl.toString() });
const checks = [];
let server, browser;
let closing = false;
const requestErrors = [];
let serverLog = '';

(async () => {
  fs.mkdirSync(out, { recursive: true });
  await admin.query(`CREATE SCHEMA ${schema}`);
  server = spawn(process.execPath, ['dist/main.js'], {
    cwd: path.join(__dirname, '../backend'), windowsHide: true,
    env: { ...process.env, ...env, NODE_ENV: 'test', DATABASE_URL: dbUrl.toString(), PORT: '3003', SESSION_SECRET: randomBytes(32).toString('hex'), PAYOS_CLIENT_ID: '', PAYOS_API_KEY: '', PAYOS_CHECKSUM_KEY: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', chunk => { serverLog += chunk; });
  server.stderr.on('data', chunk => { serverLog += chunk; });
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) throw new Error(`QA API stopped: ${serverLog.slice(-4000)}`);
    try { if ((await fetch(`${apiBase}/api/health`)).ok) break; } catch {}
    if (i === 119) throw new Error(`QA API startup timeout: ${serverLog.slice(-3000)}`);
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  browser = await chromium.launch({ headless: true, executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'America/Los_Angeles' });
  await context.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    try {
      const response = await route.fetch({ url: `${apiBase}${url.pathname}${url.search}`, maxRetries: 2 });
      await route.fulfill({ response });
    } catch {
      if (!closing) requestErrors.push(url.pathname);
      await route.abort().catch(() => {});
    }
  });
  const api = async (url, method = 'GET', data) => {
    const response = await context.request.fetch(`${apiBase}/api${url}`, { method, data });
    assert(response.ok(), `${method} ${url}: ${response.status()} ${await response.text()}`);
    return response.json();
  };
  const anonymous = await browser.newContext();
  assert.equal((await anonymous.request.get(`${apiBase}/api/rewards`)).status(), 401);
  await anonymous.close(); checks.push('Anonymous reward access is rejected (401)');
  await api('/auth/register', 'POST', { name: 'Bạn đọc BlueBook', email: `layout-${randomBytes(6).toString('hex')}@qa.local`, password: `Qa!${randomBytes(12).toString('hex')}` });
  const page = await context.newPage();
  const pageErrors = []; page.on('pageerror', error => pageErrors.push(error.message));

  const ready = async () => {
    await page.waitForFunction(() => /^\d[\d.]* Bluk$/.test(document.querySelector('.header-bluk-link strong')?.textContent || ''));
    await page.locator('.brand-logo').evaluate(img => img.decode());
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
  };
  const beforeMode = process.argv.includes('--before');
  await page.emulateMedia({reducedMotion:'reduce'});
  const books=await api('/books?limit=30');
  const book=books.items.find(b=>b.stock>5)||books.items[0];
  assert(book,'Need a real seeded book');
  await api('/recommendations/events','POST',{bookId:book.id,eventType:'view'});
  const routes=[['home','/','.scene-one'],['books','/books','.catalog-page'],['detail',`/books/${book.id}`,'.book-detail-page'],['recommendations','/','.recommendations'],['rewards','/rewards','.rewards-page'],['account','/account/profile','.account-page']];
  const measure=()=>page.evaluate(()=>{
    const target=window.qaTarget;
    const rect=s=>{const el=document.querySelector(s);if(!el)return null;const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}};
    const styles=s=>{const el=document.querySelector(s);if(!el)return null;const c=getComputedStyle(el);return Object.fromEntries(['color','backgroundColor','backgroundImage','borderTopColor','boxShadow','fontFamily','fontSize','fontWeight','lineHeight','borderRadius','padding','gap','display','gridTemplateColumns'].map(p=>[p,c[p]]))};
    const selectors=[target,'.header-inner','.brand','.header-actions','.header-bluk-link','.scene-one h1','.brand-book-object','.scene-one .cinematic-primary','.recommendation-heading h2','.recommendation-card','.catalog-page .book-card','.catalog-page .toolbar','.detail-layout','.detail-gallery','.detail-content','.detail-price strong','.stock-banner','.detail-information','.book-reviews','.review-summary-card','.rewards-card','.rewards-page h1','.rewards-box','.rewards-banner','.rewards-history','.account-layout','.account-content'];
    const header=document.querySelector('.header-inner').getBoundingClientRect(),actions=document.querySelector('.header-actions').getBoundingClientRect(),nav=document.querySelector('.site-header nav');
    return {header:rect('.header-inner'),headerStyle:styles('.header-inner'),styles:Object.fromEntries(selectors.map(s=>[s,styles(s)])),geometry:Object.fromEntries(selectors.map(s=>[s,rect(s)])),pageBackground:styles(target),shell:styles('.site-shell'),headerOverlap:document.querySelector('.site-header .brand').getBoundingClientRect().right>actions.left||getComputedStyle(nav).display!=='none'&&nav.getBoundingClientRect().right>actions.left,overflow:document.documentElement.scrollWidth>innerWidth,assets:[...document.querySelectorAll('main img,main .book-cover,main .recommendation-cover')].map(el=>({src:el.getAttribute('src'),bg:el.style.backgroundImage,color:el.style.backgroundColor})),semantic:{price:styles('.detail-price strong')?.color,stock:styles('.stock-banner')?.color}};
  });
  const layouts=[];
  for(const [width,height] of [[1440,900],[1280,800],[1024,768],[768,1024],[390,844],[360,740]]){
    await page.setViewportSize({width,height}); let header;
    for(const [name,route,target] of routes){
      await page.goto(base+route);await page.locator(target).waitFor();await ready();
      if(name==='books')await page.locator('.catalog-page .book-card').first().waitFor();
      if(name==='detail'&&await page.locator('.detail-main-image img').count())await page.locator('.detail-main-image img').evaluate(img=>img.decode());
      if(name==='recommendations'){
        await page.evaluate(()=>{document.documentElement.style.scrollSnapType='none';document.querySelector('.recommendations').scrollIntoView({behavior:'instant',block:'start'})});
        await page.waitForFunction(()=>Math.abs(document.querySelector('.recommendations').getBoundingClientRect().top)<1);
      }
      await page.evaluate(t=>{window.qaTarget=t},target);
      const snapshot=await measure(); layouts.push({width,height,name,...snapshot});
      console.log(`${beforeMode?'Before':'After'}: ${name} ${width}px`);
      if(!beforeMode){
        const before=JSON.parse(fs.readFileSync(path.join(out,'before.json'))).find(l=>l.width===width&&l.name===name);
        assert(!snapshot.overflow,`Overflow: ${name} ${width}`);assert(!snapshot.headerOverlap,`Header overlap: ${name} ${width}`);
        assert.deepEqual(snapshot.header,before.header,`Header geometry changed: ${name} ${width}`);assert.deepEqual(snapshot.headerStyle,before.headerStyle,`Header appearance changed: ${name} ${width}`);
        assert.deepEqual(snapshot.assets,before.assets,`Book/reward assets changed: ${name} ${width}`);
        assert.deepEqual(JSON.parse(JSON.stringify(snapshot.semantic)),before.semantic,`Semantic price/stock changed: ${name}`);
        if(header)assert.deepEqual(snapshot.header,header);else header=snapshot.header;
        for(const selector of Object.keys(snapshot.styles)){
          if(!snapshot.styles[selector]||!before.styles[selector])continue;
          for(const property of ['fontFamily','fontSize','fontWeight','lineHeight','borderRadius','padding','gap','display','gridTemplateColumns'])assert.equal(snapshot.styles[selector][property],before.styles[selector][property],`${name} ${width}: ${selector} ${property} changed`);
          const a=snapshot.geometry[selector],b=before.geometry[selector];assert(Math.abs(a.width-b.width)<1&&Math.abs(a.height-b.height)<1,`${name} ${width}: ${selector} size changed`);
        }
        assert.equal(await page.locator('.site-header .header-bluk-link').count(),1);
        assert(await page.locator('.header-actions').evaluate(el=>el.querySelector('.account-dropdown').nextElementSibling===el.querySelector('.cart-button')&&el.querySelector('.cart-button').nextElementSibling===el.querySelector('.header-bluk-link')&&el.lastElementChild.matches('.header-bluk-link')));
        if(name==='detail')assert.equal(snapshot.pageBackground.backgroundColor,'rgba(0, 0, 0, 0)','Gray detail background must be removed');
        if(name==='recommendations'){
          assert(snapshot.pageBackground.backgroundImage.includes('187, 207, 180'),'Sage tint must remain');
          assert(snapshot.pageBackground.backgroundImage.includes('160px'),'Top should blend from blue-white for 160px');
          assert.equal(snapshot.styles['.recommendation-heading h2'].color,'rgb(14, 50, 104)');
        }
      }
      await page.screenshot({path:path.join(out,`${beforeMode?'before':'after'}-${name}-${width}.png`)});
    }
    if(!beforeMode)checks.push(`${width}px: six views preserve header/grid/layout/fonts/assets/semantic colors; one final Bluk; no overflow/overlap; sage personalization and bright detail checked`);
  }
  fs.writeFileSync(path.join(out,beforeMode?'before.json':'after.json'),JSON.stringify(layouts,null,2));
  if(!beforeMode){
    await page.setViewportSize({width:1440,height:900});
    await page.goto(base+'/books');await page.locator('.search input').fill(book.title);
    await page.waitForFunction(title=>document.querySelectorAll('.catalog-page .book-card').length===1&&document.querySelector('.catalog-page .book-card')?.textContent.includes(title),book.title);
    await page.goto(base+`/books/${book.id}`);await page.getByRole('button',{name:'Tăng số lượng'}).click();
    assert.equal(await page.locator('.detail-quantity span').textContent(),'2');
    await page.locator('.detail-actions .add-detail').click();await page.waitForFunction(()=>document.querySelector('.cart-button > span')?.textContent==='2');
    await page.locator('.header-bluk-link').click();await page.waitForURL('**/rewards');
    await page.getByRole('button',{name:'Điểm danh',exact:true}).click();await page.locator('[aria-label="Đã điểm danh hôm nay"]').waitFor();
    const reward=await api('/rewards');assert.equal(reward.balance,200);
    await page.waitForFunction(()=>document.querySelector('.header-bluk-link strong')?.textContent==='200 Bluk');
    await page.goto(base+'/');await page.locator('.recommendation-card').first().click();await page.waitForURL('**/books/*');
    checks.push('Real listing search, product quantity/cart badge, recommendation navigation, Bluk route, check-in and API balance work');
    const compare=await context.newPage();await compare.setViewportSize({width:2400,height:1100});
    const html=mode=>`<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:20px;background:#eef5ff;font:18px Arial;color:#0e3268}main{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}figure{margin:0}figcaption{padding:10px 0;font-weight:bold}img{width:100%;display:block;border-radius:12px}</style><main>${routes.map(([name])=>`<figure><figcaption>${mode.toUpperCase()} · ${name.toUpperCase()} · 1440×900</figcaption><img src="${mode}-${name}-1440.png"></figure>`).join('')}</main>`;
    for(const mode of ['before','after']){fs.writeFileSync(path.join(out,mode+'-comparison.html'),html(mode));await compare.goto('file:///'+path.join(out,mode+'-comparison.html').replaceAll('\\','/'));await compare.locator('img').evaluateAll(images=>Promise.all(images.map(i=>i.decode())));await compare.screenshot({path:path.join(out,mode+'-comparison.png'),fullPage:true})}
    await compare.close();assert.deepEqual(pageErrors,[]);assert.deepEqual(requestErrors,[]);checks.push('No browser JavaScript errors or failed API requests; before/after six-view comparisons saved');
    fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({passed:checks.length,checks},null,2));
  }
  console.log(JSON.stringify({mode:beforeMode?'before':'after',passed:checks.length,checks},null,2));
})().catch(error=>{console.error(error);process.exitCode=1}).finally(async()=>{
  closing=true;
  if(browser)await browser.close();if(server&&server.exitCode===null){server.kill();await new Promise(resolve=>server.once('exit',resolve))}
  fs.writeFileSync(path.join(out,'api.log'),serverLog);
  await db.end();await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);await admin.end();
});
