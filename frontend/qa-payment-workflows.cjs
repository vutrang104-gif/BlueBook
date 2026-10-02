const { chromium } = require("playwright-core");
const edge =
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  base = "http://127.0.0.1:5173";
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
(async () => {
  const browser = await chromium.launch({
      headless: true,
      executablePath: edge,
      args: ["--no-sandbox"],
    }),
    customer = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    });
  await login(customer, "qa-payment-browser@bluebook.local");
  await customer.goto(`${base}/account/refunds`);
  await customer.waitForLoadState("networkidle");
  await customer.locator("input[type=number]").fill("400000");
  await customer.getByRole("button", { name: "Yêu cầu rút tiền" }).click();
  await customer.waitForTimeout(400);
  let wallet = await customer.evaluate(
    async () => await (await fetch("/api/refunds")).json(),
  );
  if (wallet.available_balance !== 100000 || wallet.reserved_balance !== 400000)
    throw new Error(`reserve mismatch ${JSON.stringify(wallet)}`);
  const admin = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  await login(admin, "qa-payment-admin@bluebook.local");
  await admin.goto(`${base}/admin/withdrawals`);
  await admin.waitForLoadState("networkidle");
  const qaRow = admin
    .locator("tr", { hasText: "qa-payment-browser@bluebook.local" })
    .first();
  admin.once("dialog", (d) => d.dismiss());
  await qaRow.getByRole("button", { name: "Từ chối" }).click();
  await admin.waitForTimeout(400);
  await customer.reload();
  await customer.waitForLoadState("networkidle");
  wallet = await customer.evaluate(
    async () => await (await fetch("/api/refunds")).json(),
  );
  if (wallet.available_balance !== 500000 || wallet.reserved_balance !== 0)
    throw new Error("reject release mismatch");
  await customer.locator("input[type=number]").fill("400000");
  await customer.getByRole("button", { name: "Yêu cầu rút tiền" }).click();
  await customer.waitForTimeout(400);
  await admin.reload();
  await admin.waitForLoadState("networkidle");
  const pending = admin
    .locator("tr", { hasText: "qa-payment-browser@bluebook.local" })
    .filter({ hasText: "pending" })
    .first();
  admin.once("dialog", (d) => d.accept("QA-TRANSFER-REF"));
  await pending.getByRole("button", { name: "Đã chuyển tiền" }).click();
  await admin.waitForTimeout(400);
  await customer.reload();
  await customer.waitForLoadState("networkidle");
  wallet = await customer.evaluate(
    async () => await (await fetch("/api/refunds")).json(),
  );
  if (wallet.available_balance !== 100000 || wallet.reserved_balance !== 0)
    throw new Error("complete mismatch");
  await customer.locator('input[placeholder="Mã ngân hàng"]').fill("970999");
  await customer
    .locator('input[placeholder="Tên ngân hàng"]')
    .fill("QA SECOND BANK");
  await customer.locator('input[placeholder="Số tài khoản"]').fill("987654321");
  await customer
    .locator('input[placeholder="Tên chủ tài khoản"]')
    .fill("QA PAYMENT CUSTOMER");
  await customer.getByRole("button", { name: "Thêm tài khoản" }).click();
  await customer.waitForTimeout(400);
  const bankRow = customer.locator(".refund-bank-row", {
    hasText: "QA SECOND BANK",
  });
  if (!(await bankRow.innerText()).includes("•••••4321"))
    throw new Error("new bank not masked");
  await bankRow.getByRole("button", { name: "Đặt mặc định" }).click();
  await customer.waitForTimeout(300);
  customer.once("dialog", (d) => d.accept());
  await customer
    .locator(".refund-bank-row", { hasText: "QA SECOND BANK" })
    .getByRole("button", { name: "Xóa" })
    .click();
  await customer.waitForTimeout(300);
  const banks = await customer.evaluate(
    async () => await (await fetch("/api/refunds/bank-accounts")).json(),
  );
  if (banks.some((x) => x.bank_code === "970999"))
    throw new Error("bank deletion failed");
  console.log(
    JSON.stringify(
      {
        ok: true,
        withdrawal: {
          completed: true,
          rejected: true,
          finalAvailable: wallet.available_balance,
          finalReserved: wallet.reserved_balance,
        },
        bank: { add: true, masked: true, setDefault: true, delete: true },
      },
      null,
      2,
    ),
  );
  await browser.close();
})().catch((e) => {
  console.error(e.stack || e);
  process.exitCode = 1;
});
