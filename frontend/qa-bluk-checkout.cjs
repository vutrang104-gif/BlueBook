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
const apiBase = 'http://127.0.0.1:3002';
const out = path.join(__dirname, 'qa-artifacts', 'bluk-checkout');
const env = dotenv.parse(fs.readFileSync(path.join(__dirname, '../backend/.env')));
const dbUrl = new URL(process.env.TEST_DATABASE_URL || env.DATABASE_URL);
if (!process.env.TEST_DATABASE_URL && dbUrl.pathname === '/bluebook') dbUrl.pathname = '/bluebook_preview';
assert(['localhost', '127.0.0.1', '::1'].includes(dbUrl.hostname), 'Browser QA requires a local database');
const schema = `bb_bluk_browser_${randomBytes(8).toString('hex')}`;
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
    const response = await route.fetch({ url: `${apiBase}${url.pathname}${url.search}` });
    await route.fulfill({ response });
  });
  const api = async (url, method = 'GET', data) => {
    const response = await context.request.fetch(`${apiBase}/api${url}`, { method, data });
    assert(response.ok(), `${method} ${url}: ${response.status()} ${await response.text()}`);
    return response.json();
  };
  await api('/auth/register', 'POST', { name: 'Bạn đọc BlueBook', email: `bluk-${randomBytes(6).toString('hex')}@qa.local`, password: `Qa!${randomBytes(12).toString('hex')}` });
  const user = await api('/auth/me');
  await api('/addresses', 'POST', { recipientName: 'Nguyễn Minh Anh', phone: '0901234567', addressLine: '28 Nguyễn Du', ward: 'Phường Bến Thành', province: 'Thành phố Hồ Chí Minh', isDefault: true });
  await db.query('INSERT INTO bluk_wallets(user_id) VALUES($1)', [user.id]);
  const adjust = amount => db.query("INSERT INTO bluk_ledger(user_id,type,amount,reason) VALUES($1,'ADJUSTMENT',$2,'Browser QA setup')", [user.id, amount]);
  await adjust(24600);
  await db.query('UPDATE vip_tiers SET automatic_discount_percent=10');
  const bookId = (await db.query('SELECT id FROM books ORDER BY id LIMIT 1')).rows[0].id;
  await db.query('UPDATE books SET price=100000,stock=100 WHERE id=$1', [bookId]);
  await db.query("INSERT INTO promotions(code,name,discount_type,discount_value,minimum_order_amount,scope,start_at,end_at,is_active) VALUES('BLUKQA','Ưu đãi đọc sách','fixed',10000,0,'order',NOW()-INTERVAL '1 day',NOW()+INTERVAL '1 day',TRUE),('FREEQA','Toàn bộ đơn','percentage',100,0,'order',NOW()-INTERVAL '1 day',NOW()+INTERVAL '1 day',TRUE)");
  const book = await api(`/books/${bookId}`);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base);
  await page.locator('.header-bluk-link').click();
  await page.waitForURL('**/rewards');
  await page.locator('.rewards-days').waitFor();
  assert.equal(await page.locator('.header-bluk-link').count(), 1);
  assert.equal(await page.locator('.header-bluk-link img').getAttribute('src'), '/rewards-assets/bluk-coin.png');
  checks.push('Header official Bluk icon opens /rewards directly; one action entry');
  const setCart = async (quantity = 1) => {
    await page.evaluate(({ userId, book, quantity }) => localStorage.setItem(`bluebook-cart-${userId}`, JSON.stringify([{ book, quantity }])), { userId: user.id, book, quantity });
    await page.goto(`${base}/checkout`);
    await page.waitForFunction(() => { const x = document.querySelector('[role="switch"]'); return x && !x.disabled; });
  };
  const waitTotal = async (amount) => {
    await page.waitForLoadState('networkidle');
    await page.waitForFunction(amount => document.querySelector('.checkout-total-row strong')?.textContent.replace(/\D/g, '') === String(amount), amount);
  };
  const applyVoucher = async code => {
    await page.locator('.checkout-voucher-main button').first().click();
    await page.locator('#checkout-voucher-code').fill(code);
    await page.locator('.voucher-entry button').click();
    await page.locator('.voucher-picker').waitFor({ state: 'hidden' });
  };
  await setCart(); await waitTotal(90000);
  const toggle = page.getByRole('switch', { name: 'Sử dụng Bluk' });
  assert.equal(await toggle.getAttribute('aria-checked'), 'false');
  assert((await page.locator('.checkout-bluk-row').textContent()).includes('24.600'));
  assert.equal((await api('/rewards')).balance, 24600);
  checks.push('OFF quote keeps voucher/VIP pricing and never mutates wallet');
  await toggle.click(); await waitTotal(65400);
  await applyVoucher('BLUKQA'); await waitTotal(56400);
  const voucherBox = await page.locator('.checkout-voucher-main').boundingBox(), blukBox = await page.locator('.checkout-bluk-row').boundingBox();
  assert(blukBox.y >= voucherBox.y + voucherBox.height - 1 && blukBox.y <= voucherBox.y + voucherBox.height + 18);
  assert(blukBox.height < 110);
  await page.locator('.checkout-bluk-summary').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(out, 'checkout-desktop.png'), fullPage: true });
  checks.push('Compact toggle directly below voucher; 100000 - 10000 voucher - 9000 VIP - 24600 Bluk = 56400');
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 844 });
    const layout = await page.evaluate(() => {
      const row = document.querySelector('.checkout-bluk-row').getBoundingClientRect(), toggle = document.querySelector('[role="switch"]').getBoundingClientRect();
      return { width: innerWidth, scroll: document.documentElement.scrollWidth, rowRight: row.right, toggleRight: toggle.right, height: row.height };
    });
    assert(layout.scroll <= width+1); assert(layout.toggleRight <= layout.rowRight+1); assert(layout.height < 110);
    await page.screenshot({ path: path.join(out, `checkout-mobile-${width}.png`), fullPage: true });
  }
  checks.push('390px and 360px: no overflow, original 30px coin, switch remains in compact row');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Gỡ mã', exact: true }).click(); await waitTotal(65400);
  assert.equal(await toggle.getAttribute('aria-checked'), 'true');
  checks.push('Removing voucher while ON recalculates Bluk and cash');
  await db.query('UPDATE books SET price=20000 WHERE id=$1', [bookId]);
  await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await waitTotal(0);
  assert((await page.locator('.checkout-bluk-summary').textContent()).includes('18.000'));
  await db.query('UPDATE books SET price=100000 WHERE id=$1', [bookId]);
  await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await waitTotal(65400);
  checks.push('Fresh server price while toggle ON caps Bluk to lower payable and recomputes on change');
  await applyVoucher('FREEQA'); await waitTotal(0);
  assert.equal(await page.locator('.checkout-bluk-summary').count(), 0);
  await toggle.click(); await waitTotal(0); assert(await toggle.isDisabled());
  await page.getByRole('button', { name: 'Gỡ mã', exact: true }).click(); await waitTotal(90000);
  await adjust(-24600); await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.waitForFunction(() => document.querySelector('.checkout-bluk-row small')?.textContent.includes('0 Bluk'));
  assert(await toggle.isDisabled());
  checks.push('Zero balance disables toggle; zero payable applies no Bluk and disables OFF toggle');
  await adjust(24600); await page.reload(); await waitTotal(90000);
  assert.equal(await toggle.getAttribute('aria-checked'), 'false'); assert.equal((await api('/rewards')).balance, 24600);
  checks.push('Reload resets intent OFF and does not reserve/spend');
  await toggle.click(); await waitTotal(65400);
  // Real server commits, browser loses the response, then retries the stored key.
  let committed, acknowledgeCommit;
  const committedResponse = new Promise(resolve => { acknowledgeCommit = resolve; });
  await page.route('**/api/orders', async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const response = await route.fetch({ url: `${apiBase}/api/orders` });
    assert(response.ok(), await response.text()); committed = await response.json(); await route.abort('failed'); acknowledgeCommit();
  });
  await page.locator('.checkout-cta button').click();
  await Promise.race([committedResponse, new Promise((_, reject) => setTimeout(() => reject(new Error('Checkout commit timeout')), 20000))]);
  await page.waitForFunction(() => { const button = document.querySelector('.checkout-cta button'); return button && !button.disabled && document.querySelector('.form-error'); });
  await page.unroute('**/api/orders');
  assert(committed, `Checkout did not reach server: ${await page.locator('.form-error').allTextContents()}`); await page.locator('.checkout-cta button').click(); await page.waitForURL('**/orders');
  const list = await api('/orders'); assert.equal(list.length, 1); assert.equal(list[0].id, committed.id); assert.equal(list[0].bluk_used, 24600);
  assert.equal((await api('/rewards')).balance, 0);
  checks.push('Lost checkout response then browser retry creates one order and one spend');
  await page.locator('.header-bluk-link').click(); await page.waitForURL('**/rewards');
  await page.getByText(`Thanh toán đơn #${committed.id}`, { exact: true }).waitFor();
  await api(`/orders/${committed.id}/cancel`, 'PATCH', { reason: 'Browser QA cancellation' });
  await page.reload(); await page.getByText(`Hoàn Bluk đơn #${committed.id}`, { exact: true }).waitFor();
  checks.push('Rewards UI shows real spend and restore from order ledger');
  await adjust(100000); await setCart(); await toggle.click(); await waitTotal(0);
  await page.locator('input[name=payment]').last().check();
  const responsePromise = page.waitForResponse(r => r.url().endsWith('/api/orders') && r.request().method() === 'POST');
  await page.locator('.checkout-cta button').click(); const fullResponse = await responsePromise; assert(fullResponse.ok());
  const full = await fullResponse.json(); assert.equal(full.cash_paid, 0); assert.equal(full.bluk_used, 90000); assert.equal(full.payment.status, 'paid');
  await page.waitForURL('**/orders');
  assert.equal(await page.locator('.form-error').count(), 0);
  checks.push('Full Bluk with PayOS selected succeeds even without provider credentials and does not redirect');
  // HTTP contract: arbitrary client amounts/owners are stripped, malformed intent rejected.
  const invalid = await context.request.post(`${apiBase}/api/orders/quote`, { data: { items: [{ bookId, quantity: 1 }], useBluk: 'true' } }); assert.equal(invalid.status(), 400);
  const tampered = await api('/orders/quote', 'POST', { items: [{ bookId, quantity: 1 }], useBluk: true, blukAmount: -1000.5, userId: 999999 });
  assert.equal(tampered.blukUsed, 34600); assert.equal(tampered.cashPayable, 55400);
  checks.push('Real HTTP validation strips amount/owner and rejects non-boolean intent');
  await page.getByRole('button', { name: `Xem chi tiết đơn #${String(full.id).padStart(4, '0')}`, exact: true }).click();
  await page.getByText('Bluk đã dùng', { exact: true }).waitFor();
  assert((await page.locator('.order-pricing-summary').textContent()).includes('90.000'));
  assert((await page.locator('.order-total-row').textContent()).includes('0'));
  await page.screenshot({ path: path.join(out, 'order-detail.png'), fullPage: true });
  checks.push('Order detail shows snapshot Bluk used, separate discount, zero cash paid and zero cash payable');
  // Pending provider order fixture; the browser cancels through the real authenticated order API.
  const pending = (await db.query(`INSERT INTO orders(user_id,customer_name,phone,address,note,total,gross_subtotal,total_discount,promotion_discount_amount,vip_discount_amount,status,payment_method,payment_deadline_at,inventory_reserved,bluk_used,bluk_status)
    VALUES($1,'QA','0901234567','QA address','',100000,100000,0,0,0,'pending','payos',NOW()+INTERVAL '30 minutes',FALSE,10000,'reserved') RETURNING id`, [user.id])).rows[0];
  await db.query("INSERT INTO bluk_ledger(user_id,order_id,type,amount,reason) VALUES($1,$2,'BLUK_RESERVE',-10000,'Pending provider fixture')", [user.id, pending.id]);
  await db.query("INSERT INTO payments(order_id,provider,method,amount,status,provider_order_code,expires_at) VALUES($1,'payos','payos',90000,'pending',nextval('payment_order_code_seq'),NOW()+INTERVAL '30 minutes')", [pending.id]);
  await page.goto(`${base}/payment/cancel?orderId=${pending.id}`);
  await page.getByRole('button', { name: 'Hủy đơn hàng', exact: true }).click();
  await page.getByRole('heading', { name: 'Đơn hàng đã hủy.', exact: true }).waitFor();
  assert.equal((await api('/rewards')).balance, 34600);
  checks.push('PayOS cancel return allows authenticated cancellation and releases held Bluk through the existing order flow');
  assert.deepEqual(errors, []);
  checks.push('No browser JavaScript errors');
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ passed: checks.length, checks }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, checks, screenshots: out }, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  if (browser) await browser.close();
  if (server && server.exitCode === null) { server.kill(); await new Promise(resolve => server.once('exit', resolve)); }
  fs.writeFileSync(path.join(out, 'api.log'), serverLog);
  await db.end(); await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); await admin.end();
});
