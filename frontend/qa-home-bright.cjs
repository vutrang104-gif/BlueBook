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
const out = path.join(__dirname, 'qa-artifacts', 'home-bright');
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

  const ready = async () => {
    await page.waitForFunction(() => document.querySelector('.header-bluk-link strong')?.textContent === '0 Bluk');
    await page.locator('.brand-book-cover').evaluate(img => img.decode());
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
  };
  const layouts = [];
  for (const [width,height] of [[1440,900],[1280,800],[1024,768],[768,1024],[390,844],[360,740]]) {
    await page.setViewportSize({width,height});
    await page.goto(`${base}/`); await ready();
    const layout = await page.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
      return {copy:rect('.scene-one-copy'),book:rect('.brand-book-object'),header:rect('.header-inner'),brand:rect('.brand'),actions:rect('.header-actions'),overflow:document.documentElement.scrollWidth > innerWidth,headingColor:getComputedStyle(document.querySelector('.scene-one')).color,background:getComputedStyle(document.querySelector('.scene-one')).backgroundImage};
    });
    assert(!layout.overflow, `Overflow at ${width}`);
    assert(layout.brand.right <= layout.actions.left, `Header overlap at ${width}`);
    assert(layout.book.top >= 74 && layout.book.bottom <= height, `Book clipped at ${width}`);
    assert(layout.copy.bottom <= layout.book.top || layout.copy.right < layout.book.left, `Text/book overlap at ${width}`);
    assert.equal(await page.locator('.site-header a[href="/rewards"]').count(),1);
    assert.equal(await page.locator('.site-header img[src$="bluk-coin.png"]').count(),1);
    assert(await page.locator('.header-actions').evaluate(el => el.querySelector('.account-dropdown').nextElementSibling === el.querySelector('.cart-button') && el.querySelector('.cart-button').nextElementSibling === el.querySelector('.header-bluk-link') && el.querySelector('.header-bluk-link') === el.lastElementChild));
    const cover = await page.locator('.brand-book-cover').evaluate(img=>({w:img.naturalWidth,h:img.naturalHeight}));
    assert(Math.abs(cover.w/cover.h - 300/430) < .01, 'Cover retains its aspect ratio');
    assert(layout.background.includes('radial-gradient') && layout.background.includes('238, 244, 253'));
    layouts.push({width,height,...layout});
    await page.screenshot({path:path.join(out,`after-${width}.png`)});
  }
  checks.push('Six desktop/laptop/tablet/mobile viewports: light atmospheric background, readable hero, sharp vector cover, no page overflow or text/book/header overlap');
  checks.push('Every viewport: one real backend balance chip after Profile and Cart');
  await page.setViewportSize({width:1440,height:900});
  await page.goto(`${base}/`); await ready();
  const headerStyle = await page.locator('.header-inner').evaluate(el=>({background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color,height:el.getBoundingClientRect().height}));
  await page.locator('.header-bluk-link').click();
  await page.waitForURL('**/rewards');
  await page.locator('.rewards-days').waitFor();
  assert.deepEqual(await page.locator('.header-inner').evaluate(el=>({background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color,height:el.getBoundingClientRect().height})), headerStyle);
  await page.locator('.site-header').screenshot({path:path.join(out,'header-rewards.png')});
  checks.push('Shared Home/Rewards capsule style matches and Bluk navigates correctly');
  await page.locator('.site-header .brand').click(); await ready();
  await page.locator('.site-header').screenshot({path:path.join(out,'header-home.png')});
  await page.locator('.scene-one .cinematic-secondary').click();
  await page.waitForFunction(()=>document.querySelector('.cinematic-home').dataset.cinematicState === '1');
  await page.screenshot({path:path.join(out,'campaign.png')});
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(()=>document.querySelector('.cinematic-home').dataset.cinematicState === '2');
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(()=>document.querySelector('.cinematic-home').dataset.cinematicState === '1');
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(()=>document.querySelector('.cinematic-home').dataset.cinematicState === '0');
  checks.push('Secondary CTA and keyboard cinematic transitions still work');
  await page.locator('nav a[href="/#featured-stage"]').click();
  await page.waitForFunction(()=>document.querySelector('.cinematic-home').dataset.cinematicState === '1');
  checks.push('Featured menu reaches campaign rather than merely resetting to the intro');
  await page.goto(`${base}/`); await ready();
  await page.locator('.scene-one .cinematic-primary').click();
  await page.waitForFunction(()=>document.querySelector('#books').getBoundingClientRect().top < 200);
  checks.push('Primary CTA reaches the existing bookstore catalog');
  await page.goto(`${base}/`); await ready();
  await page.locator('nav a[href="/books"]').click();
  await page.waitForURL('**/books');
  checks.push('Explore menu retains Books navigation');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(`${base}/`); await ready();
  await page.screenshot({path:path.join(out,'reduced-motion.png')});
  await page.locator('.scene-one .cinematic-secondary').click();
  await page.waitForFunction(()=>document.querySelector('.scene-two').getBoundingClientRect().top < 200);
  checks.push('Reduced-motion layout remains readable and campaign CTA works');
  assert.deepEqual(pageErrors,[]);
  checks.push('No browser JavaScript errors');
  fs.writeFileSync(path.join(out,'layout.json'),JSON.stringify(layouts,null,2));
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({passed:checks.length,checks},null,2));
  console.log(JSON.stringify({passed:checks.length,checks,screenshots:out},null,2));
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  if (browser) await browser.close();
  if (server && server.exitCode === null) { server.kill(); await new Promise(resolve => server.once('exit', resolve)); }
  fs.writeFileSync(path.join(out, 'api.log'), serverLog);
  await db.end();
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await admin.end();
});

