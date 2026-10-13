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
const apiBase = 'http://127.0.0.1:3002';
const out = path.join(__dirname, 'qa-artifacts', 'ui-scale');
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
    env: { ...process.env, ...env, NODE_ENV: 'test', DATABASE_URL: dbUrl.toString(), PORT: '3002', SESSION_SECRET: randomBytes(32).toString('hex'), PAYOS_CLIENT_ID: '', PAYOS_API_KEY: '', PAYOS_CHECKSUM_KEY: '' },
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
  const snapshot = () => page.evaluate(() => {
    const box = s => { const r = document.querySelector(s).getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height}; };
    const style = (s, props) => { const css = getComputedStyle(document.querySelector(s)); return Object.fromEntries(props.map(p => [p,css[p]])); };
    const styles = ['fontFamily','fontSize','lineHeight','letterSpacing','color','backgroundColor','backgroundImage','borderRadius','paddingTop','paddingRight','paddingBottom','paddingLeft','gap'];
    const hero = document.querySelector('.scene-one');
    const rewards = document.querySelector('.rewards-days');
    return {
      header:box('.header-inner'),
      headerStyle:style('.header-inner',['height','paddingTop','paddingRight','paddingBottom','paddingLeft','borderRadius','gap','backgroundColor','color']),
      brand:style('.site-header .brand',['fontFamily','fontSize','gap']), icon:box('.brand-icon'),
      nav:style('.header-inner nav',['gap','display']), navItem:style('.header-inner nav a',['fontSize','paddingTop','paddingRight','paddingBottom','paddingLeft']),
      profile:box('.account-button'), chip:box('.header-bluk-link'), cart:box('.cart-button'), actions:style('.header-actions',['gap']),
      content: hero ? {x:parseFloat(getComputedStyle(hero).paddingLeft),width:innerWidth-parseFloat(getComputedStyle(hero).paddingLeft)-parseFloat(getComputedStyle(hero).paddingRight)} : box(rewards ? '.rewards-wrap' : '.account-layout'),
      footer:box('.footer'),
      overflow:document.documentElement.scrollWidth>innerWidth,
      overlap:document.querySelector('.site-header .brand').getBoundingClientRect().right>document.querySelector('.header-actions').getBoundingClientRect().left,
      background:style(document.querySelector('.site-shell') ? '.site-shell' : 'main',['backgroundColor','backgroundImage']),
      hero:hero ? {title:hero.querySelector('h1').textContent,copy:hero.querySelector('.scene-one-copy p').textContent,heading:style('.scene-one h1',styles),cta:style('.scene-one .cinematic-primary',styles),book:style('.brand-book-object',['width','height','aspectRatio']),asset:document.querySelector('.brand-book-cover').getAttribute('src')} : null,
      rewards:rewards ? {heading:style('.rewards-page h1',styles),day:style('.rewards-day',styles),card:style('.rewards-card',styles),banner:document.querySelector('.rewards-banner').getAttribute('src'),boxes:[...document.querySelectorAll('.rewards-box img')].map(i=>i.getAttribute('src'))} : null,
    };
  });
  const routes = [['home','/'],['rewards','/rewards'],['account','/account/profile']];
  const layouts = [];
  for (const [width,height] of [[1920,1080],[1440,900],[1280,800],[1024,768],[768,1024],[390,844],[360,740]]) {
    await page.setViewportSize({width,height});
    let reference;
    for (const [name,route] of routes) {
      await page.goto(`${base}${route}`); await ready();
      if(name==='rewards') await page.locator('.rewards-banner').evaluate(img=>img.decode());
      if(name==='home') await page.locator('.brand-book-cover').evaluate(img=>img.decode());
      const layout=await snapshot(); layouts.push({width,height,name,...layout});
      console.log(`${beforeMode?'Baseline':'QA'}: ${name} ${width}px`);
      if(!beforeMode) {
        assert(!layout.overflow, `${name}: overflow at ${width}`);
        assert(!layout.overlap, `${name}: header overlap at ${width}`);
        const expectedWidth=Math.min(1400,width-(width<=600?24:48));
        assert.equal(layout.header.width,expectedWidth,`${name} header width at ${width}`);
        assert(Math.abs(layout.header.x-layout.content.x)<1,`${name}: content left edge differs at ${width}`);
        assert(Math.abs(layout.header.width-layout.content.width)<1,`${name}: content width differs at ${width}`);
        assert(Math.abs(layout.header.x-layout.footer.x)<1,`${name}: footer grid differs at ${width}`);
        if(reference) {
          for(const key of ['header','headerStyle','brand','icon','nav','navItem','profile','chip','cart','actions']) assert.deepEqual(layout[key],reference[key],`${name}: shared ${key} at ${width}`);
        } else reference=layout;
        assert.equal(await page.locator('header.site-header').count(),1);
        assert.equal(await page.locator('.site-header a[href="/rewards"]').count(),1);
        assert.equal(await page.locator('.site-header img[src$="bluk-coin.png"]').count(),1);
        assert(await page.locator('.header-actions').evaluate(el=>el.querySelector('.account-dropdown').nextElementSibling===el.querySelector('.cart-button')&&el.querySelector('.cart-button').nextElementSibling===el.querySelector('.header-bluk-link')&&el.querySelector('.header-bluk-link')===el.lastElementChild));
        const before=JSON.parse(fs.readFileSync(path.join(out,'before.json'))).find(l=>l.width===width&&l.name===name);
        if(name==='home') {
          const {book,...hero}=layout.hero, {book:oldBook,...oldHero}=before.hero;
          assert.deepEqual(hero,oldHero,`Home typography/copy/CTA/artwork changed at ${width}`);
          assert(parseFloat(book.width)>parseFloat(oldBook.width)&&parseFloat(book.width)<=parseFloat(oldBook.width)*1.1,`Book scale must increase gently at ${width}`);
          assert.equal(book.aspectRatio,oldBook.aspectRatio);
          assert.equal(layout.header.height,width<=600?56:64);
          assert.equal(layout.headerStyle.borderRadius,before.headerStyle.borderRadius);
          assert.equal(layout.headerStyle.backgroundColor,before.headerStyle.backgroundColor);
          assert.equal(layout.navItem.fontSize,'13px');
          assert.equal(await page.locator('.header-note').evaluate(el=>getComputedStyle(el).fontSize),'13px');
          assert.equal(layout.chip.height,before.chip.height);
          const boxes=await page.evaluate(()=>{
            const rect=s=>document.querySelector(s).getBoundingClientRect();const nav=document.querySelector('.site-header nav');
            return {copy:rect('.scene-one-copy').toJSON(),book:rect('.brand-book-object').toJSON(),navVisible:getComputedStyle(nav).display!=='none',navRight:nav.getBoundingClientRect().right,actionsLeft:rect('.header-actions').left};
          });
          assert(boxes.book.top>=layout.header.y+layout.header.height&&boxes.book.bottom<=height,`Book clipped at ${width}`);
          assert(boxes.copy.bottom<=boxes.book.top||boxes.copy.right<boxes.book.left,`Hero overlap at ${width}`);
          assert(!boxes.navVisible||boxes.navRight<=boxes.actionsLeft,`Nav/action overlap at ${width}`);
        }
        if(name==='rewards') {
          const {heading,...design}=layout.rewards,{heading:oldHeading,...oldDesign}=before.rewards;
          assert.deepEqual(design,oldDesign,`Rewards cards/banner/boxes changed at ${width}`);
          const {color,...headingStyle}=heading,{color:oldColor,...oldHeadingStyle}=oldHeading;
          assert.deepEqual(headingStyle,oldHeadingStyle,`Rewards heading size/spacing changed at ${width}`);
          for(const selector of ['.rewards-page h1','.rewards-game h2','.rewards-history h2'])assert.equal(await page.locator(selector).evaluate(el=>getComputedStyle(el).fontWeight),'750');
        }
        if(name==='account') assert(layout.background.backgroundImage.includes('radial-gradient'),'Account must have icy haze');
      }
      await page.screenshot({path:path.join(out,`${beforeMode?'before':'after'}-${name}-${width}.png`)});
    }
    if(!beforeMode) checks.push(`${width}px: shared 64/56px capsule; Profile → Cart → one final Bluk; larger book without clipping; unchanged headline/CTA/reward cards and heading sizes; no overlap/overflow`);
  }
  fs.writeFileSync(path.join(out,beforeMode?'before.json':'after.json'),JSON.stringify(layouts,null,2));
  if(!beforeMode) {
    await page.setViewportSize({width:1440,height:900});
    await page.goto(`${base}/account/profile`); await ready();
    await page.getByRole('button',{name:'Mở tài khoản'}).click();
    await page.locator('.account-menu').waitFor(); await page.keyboard.press('Escape');
    assert.equal(await page.locator('.account-menu').count(),0);
    await page.locator('.header-bluk-link').click(); await page.waitForURL('**/rewards');
    await page.getByRole('button',{name:'Điểm danh',exact:true}).click();
    await page.locator('[aria-label="Đã điểm danh hôm nay"]').waitFor();
    const claimed=await api('/rewards'); assert.equal(claimed.balance,200);
    await page.waitForFunction(value=>document.querySelector('.header-bluk-link strong')?.textContent===`${value.toLocaleString('vi-VN')} Bluk`,claimed.balance);
    await page.getByRole('button',{name:'Mở hộp quà 3',exact:true}).click();
    await page.locator('.rewards-box.is-opened').waitFor();
    const opened=await api('/rewards'); assert.equal(opened.campaign.selectedBox,3);
    await page.waitForFunction(value=>document.querySelector('.header-bluk-link strong')?.textContent===`${value.toLocaleString('vi-VN')} Bluk`,opened.balance);
    await page.goto(`${base}/account/profile`); await page.waitForFunction(value=>document.querySelector('.header-bluk-link strong')?.textContent===`${value.toLocaleString('vi-VN')} Bluk`,opened.balance);
    checks.push('Bluk click → Rewards; real check-in/box rewards update one shared balance; balance persists on Account; profile menu Escape works');
    for(const route of ['/books','/cart','/checkout','/orders','/account/addresses','/account/security']) {
      await page.goto(`${base}${route}`); await page.locator('.brand-logo').evaluate(img=>img.decode()); await ready();
      const layout=await page.evaluate(()=>{
        const header=document.querySelector('.header-inner').getBoundingClientRect();
        return {width:header.width,y:header.y,overlap:document.querySelector('.site-header .brand').getBoundingClientRect().right>document.querySelector('.header-actions').getBoundingClientRect().left,overflow:document.documentElement.scrollWidth>innerWidth};
      });
      assert.equal(layout.width,1392);assert.equal(layout.y,16);assert(!layout.overlap);assert(!layout.overflow);
    }
    checks.push('Catalog/Cart/Checkout/Orders/Addresses/Security also reuse the same capsule without overflow');
    await page.goto(`${base}/`); await ready();
    await page.evaluate(()=>{window.qaHeader=document.querySelector('.site-header')});
    await page.locator('.header-bluk-link').click(); await page.waitForURL('**/rewards');
    await page.getByRole('button',{name:'Mở tài khoản'}).click();
    await page.locator('.account-menu').getByRole('button',{name:'Tài khoản',exact:true}).click();await page.waitForURL('**/account/profile');
    assert(await page.evaluate(()=>window.qaHeader===document.querySelector('.site-header')),'SPA route switches must reuse the header DOM');
    await page.locator('.site-header .brand').click();await page.waitForURL(base+'/');
    assert(await page.evaluate(()=>window.qaHeader===document.querySelector('.site-header')));
    checks.push('Home → Rewards → Account → Home client navigation keeps the exact same header DOM');
    const comparison = `<!doctype html><html lang="vi"><meta charset="utf-8"><title>Home / Rewards / Account — 1440×900</title><style>body{margin:0;padding:20px;background:#eef5ff;font:16px Arial;color:#183b6b}main{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}figure{margin:0}figcaption{padding:12px 0;font-weight:bold}img{display:block;width:100%;border:1px solid #d8e6fa;border-radius:12px;box-sizing:border-box}</style><main>${routes.map(([name])=>`<figure><figcaption>${name.toUpperCase()} · 1440×900</figcaption><img src="after-${name}-1440.png"></figure>`).join('')}</main></html>`;
    fs.writeFileSync(path.join(out,'comparison.html'),comparison);
    const compare=await context.newPage();await compare.setViewportSize({width:2200,height:520});
    await compare.goto('file:///'+path.join(out,'comparison.html').replaceAll('\\','/'));
    await compare.locator('img').evaluateAll(images=>Promise.all(images.map(i=>i.decode())));
    await compare.screenshot({path:path.join(out,'comparison.png'),fullPage:true});await compare.close();
    await page.emulateMedia({reducedMotion:'reduce'}); await page.goto(`${base}/`); await page.locator('.scene-one .cinematic-secondary').click();
    await page.waitForFunction(()=>document.querySelector('.scene-two').getBoundingClientRect().top<200);
    checks.push('Home reduced-motion campaign CTA remains functional');
    assert.deepEqual(requestErrors,[]); assert.deepEqual(pageErrors,[]); checks.push('No browser JavaScript errors or failed API requests');
    fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({passed:checks.length,checks},null,2));
  }
  console.log(JSON.stringify({mode:beforeMode?'baseline':'after',passed:checks.length,checks,screenshots:out},null,2));
})().catch(error=>{console.error(error);process.exitCode=1}).finally(async()=>{
  closing = true;
  if(browser) await browser.close();
  if(server&&server.exitCode===null){server.kill();await new Promise(resolve=>server.once('exit',resolve))}
  fs.writeFileSync(path.join(out,'api.log'),serverLog);
  await db.end();await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);await admin.end();
});
