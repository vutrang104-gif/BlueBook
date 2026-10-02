const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");
const edge =
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const base = "http://127.0.0.1:5173";
const output = path.join(__dirname, "qa-artifacts", "payment-hardening");
fs.mkdirSync(output, { recursive: true });
const widths = [1440, 1280, 768, 390];
const results = [];
const qaPassword = process.env.BLUEBOOK_QA_PASSWORD;
if (!qaPassword) throw new Error("Thiếu biến môi trường BLUEBOOK_QA_PASSWORD");
async function login(page, email) {
  await page.goto(base);
  await page.evaluate(
    async ({ email, password }) => {
      const r = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!r.ok) throw new Error(await r.text());
    },
    { email, password: qaPassword },
  );
  await page.reload();
}
async function overflow(page) {
  return page.evaluate(() => ({
    viewport: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
    overflow:
      document.documentElement.scrollWidth > innerWidth ||
      document.body.scrollWidth > innerWidth,
  }));
}
async function shot(page, width, name) {
  await page.screenshot({
    path: path.join(output, `${width}-${name}.png`),
    fullPage: true,
  });
  const size = await overflow(page);
  results.push({ width, page: name, ...size, url: page.url() });
  if (size.overflow)
    throw new Error(
      `${name}@${width} horizontal overflow ${size.scrollWidth}/${size.viewport}`,
    );
}
(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: edge,
    args: ["--no-sandbox"],
  });
  let orderId = null;
  for (const width of widths) {
    const context = await browser.newContext({
        viewport: { width, height: 900 },
      }),
      page = await context.newPage();
    page.on("dialog", (d) =>
      d.accept(width === 1440 ? "QA browser action" : ""),
    );
    await login(page, "qa-payment-browser@bluebook.local");
    const setup = await page.evaluate(async () => {
      const books = await (await fetch("/api/books?limit=1")).json(),
        book = (books.items || books)[0];
      let addresses = await (await fetch("/api/addresses")).json();
      if (!addresses.length) {
        const r = await fetch("/api/addresses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recipientName: "QA Customer",
            phone: "0900000000",
            addressLine: "1 QA Street",
            ward: "QA Ward",
            district: "QA District",
            province: "QA Province",
            isDefault: true,
          }),
        });
        addresses = [await r.json()];
      }
      const me = await (await fetch("/api/auth/me")).json();
      localStorage.setItem(
        `bluebook-cart-${me.id}`,
        JSON.stringify([{ book, quantity: 1 }]),
      );
      return { book, address: addresses[0] };
    });
    await page.goto(`${base}/checkout`);
    await page.waitForLoadState("networkidle");
    await page.getByText("Thanh toán online qua QR ngân hàng").waitFor();
    await shot(page, width, "checkout-cod");
    await page.getByLabel("Thanh toán online qua QR ngân hàng").check();
    const payButton = page.locator(".checkout-cta button");
    if (
      !((await payButton.textContent()) || "").includes("Đặt hàng & thanh toán")
    )
      throw new Error("payOS CTA text missing");
    await shot(page, width, "checkout-payos-selected");
    if (width === 1440) {
      const created = await page.evaluate(
        async ({ setup }) => {
          const r = await fetch("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              idempotencyKey: crypto.randomUUID(),
              paymentMethod: "cod",
              addressId: setup.address.id,
              note: "QA COD",
              items: [{ bookId: setup.book.id, quantity: 1 }],
            }),
          });
          if (!r.ok) throw new Error(await r.text());
          return r.json();
        },
        { setup },
      );
      orderId = created.id;
    }
    await page.goto(`${base}/orders`);
    await page.waitForLoadState("networkidle");
    if (orderId) {
      const button = page.getByRole("button", { name: /Xem chi tiết/ }).first();
      if (await button.count()) {
        await button.click();
        await page.waitForTimeout(300);
        const text = await page.locator("body").innerText();
        if (!text.includes("COD"))
          throw new Error("COD payment method missing in order detail");
        if (text.includes("Thanh toán lại"))
          throw new Error("COD incorrectly shows retry");
      }
    }
    await shot(page, width, "orders");
    await page.goto(`${base}/account/refunds`);
    await page.waitForLoadState("networkidle");
    const refundText = await page.locator("body").innerText();
    if (
      !refundText.includes("Số dư hoàn tiền") ||
      !refundText.includes("•••••6789")
    )
      throw new Error("Refund balance or masked bank missing");
    await shot(page, width, "refund-balance");
    if (orderId) {
      const before = await page.evaluate(
        async (id) =>
          await (await fetch(`/api/payments/orders/${id}/status`)).json(),
        orderId,
      );
      await page.goto(
        `${base}/payment/return?orderId=${orderId}&success=true&status=PAID`,
      );
      await page.waitForTimeout(500);
      const after = await page.evaluate(
        async (id) =>
          await (await fetch(`/api/payments/orders/${id}/status`)).json(),
        orderId,
      );
      if (before.payment?.status !== after.payment?.status)
        throw new Error("return query mutated payment");
      await shot(page, width, "payment-return-unpaid");
    }
    await context.close();
  }
  const adminContext = await browser.newContext({
      viewport: { width: 390, height: 900 },
    }),
    admin = await adminContext.newPage();
  admin.on("dialog", (d) => d.accept());
  await login(admin, "qa-payment-admin@bluebook.local");
  await admin.goto(`${base}/admin/withdrawals`);
  await admin.waitForLoadState("networkidle");
  await shot(admin, 390, "admin-withdrawals");
  if (orderId) {
    await admin.goto(`${base}/admin/orders/${orderId}`);
    await admin.waitForLoadState("networkidle");
    const t = await admin.locator("body").innerText();
    if (!t.includes("COD") || !t.includes("THANH TOÁN"))
      throw new Error("Admin order payment info missing");
    await shot(admin, 390, "admin-order-detail");
  }
  await adminContext.close();
  await browser.close();
  console.log(JSON.stringify({ ok: true, orderId, results }, null, 2));
})().catch(async (error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
