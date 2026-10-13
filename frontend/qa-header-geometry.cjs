// Real HTTP/browser QA against a disposable PostgreSQL schema; no reward fixtures enter the live database.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('../backend/node_modules/pg');
const dotenv = require('../backend/node_modules/dotenv');

const base = process.env.BLUEBOOK_QA_URL || 'http://127.0.0.1:5173';
const apiBase = 'http://127.0.0.1:3001';
const out = path.join(__dirname, 'qa-artifacts', 'header-geometry');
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
let serverLog = '';

(async () => {
  fs.mkdirSync(out, { recursive: true });
  await admin.query(`CREATE SCHEMA ${schema}`);
  server = spawn(process.execPath, ['dist/main.js'], {
    cwd: path.join(__dirname, '../backend'), windowsHide: true,
    env: { ...process.env, ...env, NODE_ENV: 'test', DATABASE_URL: dbUrl.toString(), PORT: '3001', SESSION_SECRET: randomBytes(32).toString('hex'), PAYOS_CLIENT_ID: '', PAYOS_API_KEY: '', PAYOS_CHECKSUM_KEY: '' },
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
    const response = await route.fetch({ url: `${apiBase}${url.pathname}${url.search}` });
    await route.fulfill({ response });
  });
  const api = async (url, method = 'GET', data) => {
    const response = await context.request.fetch(`${apiBase}/api${url}`, { method, data });
    assert(response.ok(), `${method} ${url}: ${response.status()} ${await response.text()}`);
    return response.json();
  };
  const anonymous = await browser.newContext();
  assert.equal((await anonymous.request.get(`${apiBase}/api/rewards`)).status(), 401);
  await anonymous.close(); checks.push('Anonymous reward access is rejected (401)');
  await api('/auth/register', 'POST', { name: 'Báº¡n Ä‘á»c BlueBook', email: `rewards-${randomBytes(6).toString('hex')}@qa.local`, password: `Qa!${randomBytes(12).toString('hex')}` });
  const page = await context.newPage();
  const pageErrors = []; page.on('pageerror', error => pageErrors.push(error.message));


  const beforeMode = process.argv.includes('--before');
  await page.emulateMedia({reducedMotion:'reduce'});
  const ready = async () => {
    await page.waitForFunction(() => document.querySelector('.header-bluk-link strong')?.textContent === '0 Bluk');
    await page.locator('.brand-book-cover').evaluate(img=>img.decode());
    await page.evaluate(()=>document.fonts.ready);
  };
  const measure = () => page.evaluate(()=>{
    const box = selector=>document.querySelector(selector).getBoundingClientRect().toJSON();
    const style = (selector,props)=>{const css=getComputedStyle(document.querySelector(selector));return Object.fromEntries(props.map(p=>[p,css[p]]));};
    return {header:box('.header-inner'),logo:style('.brand',['fontSize']),icon:box('.brand-icon'),profile:box('.account-button'),chip:box('.header-bluk-link'),cart:box('.cart-button'),nav:style('.header-inner nav',['gap']),navItem:style('.header-inner nav a',['fontSize']),actions:style('.header-actions',['gap']),padding:style('.header-inner',['paddingTop','paddingRight','paddingBottom','paddingLeft']),hero:{copy:box('.scene-one-copy'),heading:style('.scene-one h1',['fontSize','lineHeight','color']),background:style('.scene-one',['backgroundImage']),bookAsset:document.querySelector('.brand-book-cover').getAttribute('src')},overflow:document.documentElement.scrollWidth>innerWidth};
  });
  await page.goto(`${base}/`); await ready();
  if(beforeMode){
    fs.writeFileSync(path.join(out,'before.json'),JSON.stringify(await measure(),null,2));
    await page.screenshot({path:path.join(out,'before-bright-desktop.png')});
  }else{
    const before=JSON.parse(fs.readFileSync(path.join(out,'before.json')));
    const after=await measure();
    assert.deepEqual(after.hero,before.hero,'Home hero/artwork/background must stay unchanged');
    assert.equal(after.header.width,1400); assert.equal(after.header.height,72);
    assert.equal(after.header.x,20); assert.equal(after.logo.fontSize,'22px');
    assert.equal(after.icon.width,40);assert.equal(after.profile.width,40);assert.equal(after.cart.width,40);
    assert.equal(after.chip.height,40);assert.equal(after.navItem.fontSize,'13px');assert.equal(after.actions.gap,'16px');
    assert.equal(after.padding.paddingTop,'12px');assert.equal(after.padding.paddingLeft,'18px');
    checks.push('1440px desktop: 1400x72 capsule, 20px outer margins, 22px logo, 40px controls, 13px menu, 16px action gap, 12px vertical/18px horizontal padding');
    checks.push('Hero geometry, headline, background and book artwork match the pre-change snapshot exactly');
    await page.screenshot({path:path.join(out,'after-desktop.png')});
    await page.locator('.site-header').screenshot({path:path.join(out,'after-header.png')});
    for(const [width,height] of [[1280,800],[1024,768],[768,1024],[390,844],[360,740]]){
      await page.setViewportSize({width,height}); await page.goto(`${base}/`);await ready();
      const layout=await measure();assert(!layout.overflow,`Overflow at ${width}`);
      assert(await page.locator('.header-inner').evaluate(el=>{const brand=el.querySelector('.brand').getBoundingClientRect(),actions=el.querySelector('.header-actions').getBoundingClientRect(),nav=el.querySelector('nav');return brand.right<=actions.left && (getComputedStyle(nav).display==='none'||nav.getBoundingClientRect().right<=actions.left);}),`Header overlap at ${width}`);
      await page.screenshot({path:path.join(out,`after-${width}.png`)});
    }
    checks.push('1280/1024/768/390/360px: no header overlap or page overflow');
    await page.setViewportSize({width:1440,height:900});
    for(const route of ['/','/rewards','/cart','/account']){
      await page.goto(`${base}${route}`);await page.waitForFunction(()=>document.querySelector('.header-bluk-link strong')?.textContent==='0 Bluk');
      assert.equal(await page.locator('.site-header a[href="/rewards"]').count(),1);
      assert.equal(await page.locator('.site-header img[src$="bluk-coin.png"]').count(),1);
      assert(await page.locator('.header-actions').evaluate(el=>el.querySelector('.account-dropdown').nextElementSibling===el.querySelector('.header-bluk-link')&&el.querySelector('.header-bluk-link').nextElementSibling===el.querySelector('.cart-button')));
      await page.locator('.header-bluk-link').click();await page.waitForURL('**/rewards');
    }
    checks.push('Home/Rewards/Cart/Account: single backend balance chip between Profile and Cart; click opens Rewards');
    assert.deepEqual(pageErrors,[]);
    fs.writeFileSync(path.join(out,'after.json'),JSON.stringify(after,null,2));
    fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({passed:checks.length,checks},null,2));
    console.log(JSON.stringify({passed:checks.length,checks},null,2));
  }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  if (browser) await browser.close();
  if (server && server.exitCode === null) { server.kill(); await new Promise(resolve => server.once('exit', resolve)); }
  fs.writeFileSync(path.join(out, 'api.log'), serverLog);
  await db.end();
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await admin.end();
});

