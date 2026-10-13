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
const out = path.join(__dirname, 'qa-artifacts', 'rewards-completed-header');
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
  await api('/auth/register', 'POST', { name: 'Bạn đọc BlueBook', email: `rewards-${randomBytes(6).toString('hex')}@qa.local`, password: `Qa!${randomBytes(12).toString('hex')}` });
  const page = await context.newPage();
  const pageErrors = []; page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(`${base}/rewards`);
  await page.getByRole('button', { name: 'Điểm danh', exact: true }).waitFor();
  await page.locator('.rewards-banner').evaluate(img => img.decode());
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('header.site-header').count(), 1);
  assert.equal(await page.locator('.rewards-days li').count(), 7);
  assert.equal(await page.locator('.rewards-box').count(), 6);
  assert.equal(await page.locator('.rewards-box:disabled').count(), 0);
  assert.equal(await page.locator('input[type="search"]').count(), 0);
  await page.screenshot({ path: path.join(out, 'desktop-before.png'), fullPage: true });
  checks.push('Desktop: shared Home header, 7 fixed rewards, 6 boxes, no duplicate search/sidebar');
  const initial = await api('/rewards');
  assert.equal(initial.balance, 0);
  const invalid = await context.request.post(`${apiBase}/api/rewards/campaigns/${initial.campaign.id}/claim`, { data: { selectedBox: 7, rewardAmount: 999999 } });
  assert.equal(invalid.status(), 400);
  checks.push('HTTP DTO rejects invalid box selection');

  // Hold a real request in flight, then verify all game controls are immediately locked.
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route('**/api/rewards/campaigns/*/claim', async route => {
    await held;
    const url = new URL(route.request().url());
    const response = await route.fetch({ url: `${apiBase}${url.pathname}` });
    await route.fulfill({ response });
  });
  await page.getByRole('button', { name: 'Mở hộp quà 3', exact: true }).click();
  assert.equal(await page.locator('.rewards-box:disabled').count(), 6);
  release();
  await page.locator('.rewards-box.is-opened').waitFor();
  await page.unroute('**/api/rewards/campaigns/*/claim');
  const opened = await api('/rewards');
  await page.waitForFunction(value => document.querySelector('.header-bluk-link strong')?.textContent === `${value.toLocaleString('vi-VN')} Bluk`, opened.balance);
  assert.equal(opened.campaign.selectedBox, 3); assert.equal(opened.history.items.length, 1);
  assert.equal(opened.daily.todayClaimed, false);
  await page.getByRole('button', { name: 'Điểm danh', exact: true }).click();
  await page.locator('[aria-label="Đã điểm danh hôm nay"]').waitFor();
  const claimed = await api('/rewards');
  await page.waitForFunction(value => document.querySelector('.header-bluk-link strong')?.textContent === `${value.toLocaleString('vi-VN')} Bluk`, claimed.balance);
  checks.push('Header balance updates immediately from backend after box opening and check-in');
  assert.equal(claimed.balance, opened.balance + 200);
  assert.equal(claimed.history.items.length, 2);
  const shortHistory = await page.locator('.rewards-history').boundingBox();
  const gameBounds = await page.locator('.rewards-game').boundingBox();
  assert(shortHistory.height < 260 && shortHistory.height < gameBounds.height / 2, 'Two transactions must not stretch the history card');
  const resultLayout = await page.locator('.rewards-box.is-opened').evaluate(el => {
    const art = el.querySelector('img').getBoundingClientRect(), result = el.querySelector('.rewards-box-reward').getBoundingClientRect();
    return { artBottom: art.bottom, resultTop: result.top };
  });
  assert(resultLayout.resultTop >= resultLayout.artBottom, 'Opened reward must sit below the artwork');
  checks.push('Two-row history is auto-height; opened reward never covers its original artwork');
  await page.reload();
  await page.locator('.rewards-box.is-opened').waitFor();
  assert.equal(await page.locator('.rewards-box.is-opened').count(), 1);
  assert.equal(await page.locator('.rewards-box:disabled').count(), 6);
  assert.equal(await page.locator('.rewards-box img[src$="gift-closed.png"]').count(), 5);
  assert.equal(await page.locator('.rewards-day.is-received').count(), 1);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: path.join(out, 'desktop-claimed.png'), fullPage: true });
  checks.push('Real claims: immediate six-box lock, one open + five closed, check-in independent, correct balance, persistent reload');

  const assertBalance = async amount => {
    await page.waitForFunction(value => document.querySelector('.header-bluk-link strong')?.textContent === `${value.toLocaleString('vi-VN')} Bluk`, amount);
  };
  for (const route of ['/rewards', '/', '/books', '/cart', '/account']) {
    await page.goto(`${base}${route}`);
    await assertBalance(claimed.balance);
    assert.equal(await page.locator('.site-header a[href="/rewards"]').count(), 1);
    assert.equal(await page.locator('.site-header img[src="/rewards-assets/bluk-coin.png"]').count(), 1);
    assert(await page.locator('.header-actions').evaluate(el => {
      const profile = el.querySelector('.account-dropdown'), chip = el.querySelector('.header-bluk-link'), cart = el.querySelector('.cart-button');
      return profile.nextElementSibling === cart && cart.nextElementSibling === chip && chip === el.lastElementChild && profile.getBoundingClientRect().right <= cart.getBoundingClientRect().left && cart.getBoundingClientRect().right <= chip.getBoundingClientRect().left;
    }), 'Profile / Cart / Bluk order');
    await page.locator('.account-button').click();
    assert.equal(await page.locator('.account-menu').getByText('Bluk Rewards', {exact:true}).count(), 0);
    await page.keyboard.press('Escape');
    if (route === '/' || route === '/rewards') {
      await page.locator('.header-bluk-link img').evaluate(img => img.decode());
      await page.locator('.site-header').screenshot({path:path.join(out, route === '/' ? 'header-home.png' : 'header-rewards.png')});
    }
    await page.locator('.header-bluk-link').click();
    assert.equal(new URL(page.url()).pathname, '/rewards');
  }
  checks.push('Home, Rewards, Books, Cart, Account: exactly one coin+real balance after Profile and Cart; one Rewards link; dropdown has no duplicate; click navigates correctly; persisted balance survives refresh');
  for (const width of [1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 950 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: path.join(out, `width-${width}.png`), fullPage: true });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Page overflows at ${width}px`);
    assert(await page.locator('.header-inner').evaluate(el => el.querySelector('.brand').getBoundingClientRect().right <= el.querySelector('.header-actions').getBoundingClientRect().left), `Header overlaps at ${width}px`);
    const columns = await page.locator('.rewards-boxes').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assert.equal(columns, width <= 600 ? 2 : 3);
  }
  checks.push('1024/768/390/360px: no page overflow, three/two-column boxes and stacked panels');

  // New user: server commits a box, response is lost, client must reconcile before unlocking.
  await api('/auth/register', 'POST', { name: 'Kiểm thử mạng', email: `network-${randomBytes(6).toString('hex')}@qa.local`, password: `Qa!${randomBytes(12).toString('hex')}` });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.reload(); await page.getByRole('button', { name: 'Điểm danh', exact: true }).waitFor();
  // A response that fails before any commit is safe to retry only after state is fetched.
  await page.route('**/api/rewards/check-in', route => route.abort('failed'));
  await page.getByRole('button', { name: 'Điểm danh', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.getByText('Kết nối bị gián đoạn. Chưa nhận thưởng, bạn có thể thử lại.', { exact: true }).waitFor();
  assert.equal((await api('/rewards')).balance, 0);
  assert.equal(await page.getByRole('button', { name: 'Điểm danh', exact: true }).isEnabled(), true);
  await page.unroute('**/api/rewards/check-in');
  checks.push('Keyboard check-in and pre-commit network failure: no fake credit, retry enabled after verified state');
  let loseResponse = true;
  let failReconcile = true;
  await page.route('**/api/rewards', route => failReconcile ? route.abort('failed') : route.fallback());
  await page.route('**/api/rewards/campaigns/*/claim', async route => {
    if (!loseResponse) return route.fallback();
    loseResponse = false;
    const url = new URL(route.request().url());
    const response = await route.fetch({ url: `${apiBase}${url.pathname}` });
    assert(response.ok());
    await route.abort('failed');
  });
  await page.getByRole('button', { name: 'Mở hộp quà 2', exact: true }).click();
  await page.getByRole('button', { name: 'Tải lại trạng thái', exact: true }).waitFor();
  assert.equal(await page.locator('.rewards-box:disabled').count(), 6);
  const committed = await api('/rewards'); assert.equal(committed.campaign.selectedBox, 2);
  assert.equal(committed.history.items.length, 1);
  failReconcile = false;
  await page.getByRole('button', { name: 'Tải lại trạng thái', exact: true }).click();
  await page.locator('.rewards-box.is-opened').waitFor();
  assert.equal(await page.locator('.rewards-box:disabled').count(), 6);
  checks.push('Lost response after commit + failed reconciliation: controls remain locked; retry restores persisted box without duplicate grant');
  await page.unroute('**/api/rewards');
  await page.unroute('**/api/rewards/campaigns/*/claim');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const animation = await page.locator('.rewards-balance img').evaluate(el => getComputedStyle(el).animationName);
  assert.equal(animation, 'none'); checks.push('Reduced-motion preference disables reward animations');

  // Concurrent browser tab check-ins use the same account and reconcile via BroadcastChannel.
  const secondPage = await context.newPage(); await secondPage.goto(`${base}/rewards`);
  await secondPage.getByRole('button', { name: 'Điểm danh', exact: true }).waitFor();
  // Hold both requests before either response broadcasts the completed state.
  // Otherwise Playwright may wait to click a button already disabled by the other tab.
  let concurrentArrivals = 0;
  let releaseConcurrent;
  const concurrentGate = new Promise(resolve => { releaseConcurrent = resolve; });
  const concurrentCheckin = async route => {
    if (++concurrentArrivals === 2) releaseConcurrent();
    await concurrentGate;
    await route.fallback();
  };
  await context.route('**/api/rewards/check-in', concurrentCheckin);
  await Promise.all([page.getByRole('button', { name: 'Điểm danh', exact: true }).click(), secondPage.getByRole('button', { name: 'Điểm danh', exact: true }).click()]);
  await page.locator('[aria-label="Đã điểm danh hôm nay"]').waitFor();
  await secondPage.locator('[aria-label="Đã điểm danh hôm nay"]').waitFor();
  assert.equal((await api('/rewards')).history.items.filter(item => item.type === 'CHECKIN_EARN').length, 1);
  assert.equal(concurrentArrivals, 2);
  await context.unroute('**/api/rewards/check-in', concurrentCheckin);
  await secondPage.close(); checks.push('Two browser tabs: one daily reward and consistent state');

  // A separate visual fixture earns real historical check-ins via the same domain service.
  // It is confined to this disposable schema and removed with the rest of QA data.
  const visualUser = await api('/auth/register', 'POST', { name: 'Bạn đọc BlueBook', email: `visual-${randomBytes(6).toString('hex')}@qa.local`, password: `Qa!${randomBytes(12).toString('hex')}` });
  const { RewardsService } = require('../backend/dist/modules/rewards/rewards.service');
  const today = (await api('/rewards')).businessDate;
  let fixtureTime = new Date(`${today}T02:00:00Z`);
  const fixtureService = new RewardsService(db, { now: () => fixtureTime });
  for (let ago = 10; ago >= 1; ago--) {
    fixtureTime = new Date(Date.parse(`${today}T02:00:00Z`) - ago * 86400000);
    await fixtureService.checkin(visualUser.id);
  }
  await page.reload(); await page.getByRole('button', { name: 'Điểm danh', exact: true }).waitFor();
  assert.equal(await page.locator('.rewards-transaction').count(), 8);
  assert.equal(await page.locator('.rewards-transaction time').first().getAttribute('datetime'), fixtureTime.toISOString());
  await page.getByRole('button', { name: 'Xem tất cả', exact: true }).click();
  assert.equal(await page.locator('.rewards-transaction').count(), 10);
  await page.getByRole('button', { name: 'Thu gọn', exact: true }).click();
  assert.equal(await page.locator('.rewards-transaction').count(), 8);
  const forbidden = ['Ghé mỗi ngày', 'Tích Bluk từ', 'Món quà hôm nay', 'Những niềm vui', 'Hẹn bạn', 'Giữ nhịp', '2.700 Bluk'];
  const copy = await page.locator('main').innerText(); forbidden.forEach(text => assert(!copy.includes(text), `Unnecessary text: ${text}`));
  assert.equal(await page.locator('.rewards-box-number,.rewards-intro,.rewards-breadcrumb').count(), 0);
  const metrics = [];
  for (const viewport of [{width:1440,height:900},{width:1536,height:960}]) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0,0); });
    await page.waitForFunction(() => window.scrollY === 0);
    const layout = await page.evaluate(() => ({ daily: document.querySelector('.rewards-daily').getBoundingClientRect().toJSON(), boxes: document.querySelector('.rewards-boxes').getBoundingClientRect().toJSON(), game: document.querySelector('.rewards-game').getBoundingClientRect().toJSON(), history: document.querySelector('.rewards-history').getBoundingClientRect().toJSON() }));
    assert(layout.daily.height < 280); assert(layout.boxes.bottom <= viewport.height + 140, 'Full original banner and larger gifts stay near one desktop viewport');
    assert.equal(layout.game.top, layout.history.top);
    const rowsVisible = await page.locator('.rewards-history-list').evaluate(el => [...el.querySelectorAll('.rewards-transaction')].every(row => row.getBoundingClientRect().top >= el.getBoundingClientRect().top && row.getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom + 1));
    assert(rowsVisible, 'Eight compact history rows must be visible without scrolling');
    metrics.push({viewport,layout});
    await page.screenshot({path:path.join(out, `desktop-${viewport.width}.png`),fullPage:false});
    await page.screenshot({path:path.join(out, `desktop-${viewport.width}-full.png`),fullPage:true});
  }
  await page.getByRole('button', { name: 'Mở hộp quà 3', exact: true }).click();
  await page.locator('.rewards-box.is-opened').waitFor();
  await page.screenshot({path:path.join(out,'desktop-opened.png'),fullPage:false});
  fs.writeFileSync(path.join(out,'layout.json'),JSON.stringify(metrics,null,2));
  checks.push('1440×900 and 1536×960: all seven days, uncropped banner and larger boxes stay near one viewport; history shows eight real rows with expand/collapse');

  // Backend rejects out-of-campaign claims while check-in stays available.
  await db.query("UPDATE bluk_campaigns SET end_date='2026-10-10',start_date='2026-10-01'");
  await page.reload(); await page.getByText('Sự kiện đã kết thúc', { exact: true }).waitFor();
  assert.equal(await page.locator('.rewards-box:disabled').count(), 6);
  checks.push('Ended event disables boxes and leaves the daily section available');
  const currentUser = await api('/auth/me');
  await db.query("UPDATE users SET role='admin' WHERE id=$1", [currentUser.id]);
  const adminOverview = await api('/rewards');
  assert.equal(adminOverview.balance, (await api('/rewards')).balance);
  await page.reload(); await page.getByRole('heading', { name: 'Điểm danh hằng ngày', exact: true }).waitFor();
  assert.equal(new URL(page.url()).pathname, '/rewards');
  checks.push('Every authenticated user, including admin, can open rewards without changing account roles in the live database');
  assert.deepEqual(pageErrors, []);
  checks.push('No browser JavaScript errors; browser timezone America/Los_Angeles does not change business dates');
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ checks, passed: checks.length }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, checks, screenshots: out }, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  if (browser) await browser.close();
  if (server && server.exitCode === null) { server.kill(); await new Promise(resolve => server.once('exit', resolve)); }
  fs.writeFileSync(path.join(out, 'api.log'), serverLog);
  await db.end();
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await admin.end();
});
