const { chromium } = require("playwright-core");
const edge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const base = "http://127.0.0.1:5173";
const widths = [1440, 1280, 768, 390];
const qaPassword = process.env.BLUEBOOK_QA_PASSWORD;
if (!qaPassword) throw new Error("Thiếu biến môi trường BLUEBOOK_QA_PASSWORD");

async function login(page, email = "qa-payment-browser@bluebook.local") {
  await page.goto(base);
  await page.evaluate(async ({ email, password }) => {
    const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    if (!response.ok) throw new Error(await response.text());
  }, { email, password: qaPassword });
  await page.reload();
}
async function seedCart(page) {
  await page.evaluate(async () => {
    const payload = await (await fetch("/api/books?limit=1")).json();
    const book = (payload.items || payload)[0];
    const me = await (await fetch("/api/auth/me")).json();
    localStorage.setItem(`bluebook-cart-${me.id}`, JSON.stringify([{ book, quantity: 1 }]));
  });
}
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: edge, args: ["--no-sandbox"] });
  const results = [];
  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    await login(page);
    await seedCart(page);
    await page.goto(`${base}/account/refunds`);
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    const text = await page.locator("body").innerText();
    const refundRows = await page.locator(".refund-history-list article").count();
    const bankCards = await page.locator(".refund-bank-list article").count();
    const maskedNumber = bankCards ? await page.locator(".refund-bank-info strong").first().innerText() : "";
    if (overflow || !bankCards || !maskedNumber.includes("•") || !text.includes("Lịch sử hoàn tiền") || !text.includes("Tài khoản ngân hàng") || !text.includes("Lịch sử rút tiền")) throw new Error(`refund layout/data failed at ${width}: refundRows=${refundRows} bankCards=${bankCards} overflow=${overflow}`);
    await page.getByRole("button", { name: /Thêm tài khoản/ }).click();
    await page.getByRole("dialog").waitFor();
    if (await page.getByLabel("Mã ngân hàng").count() || await page.getByLabel("Tên ngân hàng").count()) throw new Error("technical bank inputs remain visible");
    await page.getByRole("button", { name: "Lưu tài khoản" }).click();
    if (!await page.getByText("Vui lòng chọn ngân hàng.").isVisible()) throw new Error("missing bank selection was not rejected inline");
    await page.getByRole("button", { name: /Chọn ngân hàng/ }).click();
    if (await page.getByRole("option").count() !== 10) throw new Error("supported bank list is incomplete");
    await page.getByRole("option", { name: /MB Bank/ }).click();
    if (!await page.locator(".bank-selector-trigger .bank-logo").isVisible()) throw new Error("selected bank logo missing");
    await page.getByRole("button", { name: "Đóng" }).click();
    const withdrawButton = page.getByRole("button", { name: /Rút tiền/ }).first();
    if (await withdrawButton.isEnabled()) { await withdrawButton.click(); await page.getByRole("dialog").waitFor(); await page.getByRole("button", { name: "Đóng" }).click(); }
    results.push({ width, refunds: "PASS", refundRows, bankCards, overflow: false });
    await context.close();
  }

  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  let orderPosts = 0;
  page.on("request", request => { if (request.method() === "POST" && new URL(request.url()).pathname === "/api/orders") orderPosts++; });
  await login(page);
  await seedCart(page);
  await page.route("**/api/addresses", route => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.goto(`${base}/checkout`);
  await page.waitForLoadState("networkidle");
  await page.locator(".checkout-cta .primary-button").click();
  await page.getByText("Vui lòng chọn hoặc thêm địa chỉ giao hàng.").waitFor();
  const focused = await page.locator(".checkout-shipping-column").evaluate(node => document.activeElement === node);
  if (orderPosts || !focused) throw new Error(`invalid checkout side effect=${orderPosts} focused=${focused}`);
  results.push({ checkoutNoAddress: "PASS", orderPosts, addressFocused: focused });
  await page.unroute("**/api/addresses");
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Thanh toán online qua QR ngân hàng").check();
  const validReady = await page.locator(".checkout-selected-address").isVisible() && await page.locator(".checkout-cta .primary-button").isEnabled();
  if (!validReady || orderPosts) throw new Error(`valid checkout readiness failed ready=${validReady} sideEffect=${orderPosts}`);
  results.push({ checkoutValidAddressReady: "PASS", payOSNotStarted: true });
  await context.close();

  for (const width of widths) {
    const adminContext = await browser.newContext({ viewport: { width, height: 900 } });
    const admin = await adminContext.newPage();
    await login(admin, "qa-payment-admin@bluebook.local");
    await admin.goto(`${base}/admin/withdrawals`);
    await admin.waitForLoadState("networkidle");
    const overflow = await admin.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    const cards = admin.locator(".bo-withdrawal-card");
    if (overflow || !await cards.count()) throw new Error(`admin withdrawal layout failed at ${width}`);
    const account = (await cards.first().locator(".bo-account-number b").innerText()).trim();
    if (!account || account.includes("•")) throw new Error("admin account number is missing or masked");
    results.push({ width, adminWithdrawals: "PASS", fullAccountNumber: true, overflow: false });
    await adminContext.close();
  }
  await browser.close();
  console.log(JSON.stringify(results, null, 2));
})().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
