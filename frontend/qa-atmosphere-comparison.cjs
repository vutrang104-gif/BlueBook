// Assemble the captured six views into an inspectable before/after artifact.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const out = path.join(__dirname, 'qa-artifacts', 'atmosphere');
const views = ['home', 'books', 'detail', 'recommendations', 'rewards', 'account'];
const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><title>BlueBook atmosphere — before / after</title><style>body{margin:0;padding:24px;background:#eef5ff;color:#0e3268;font:18px Arial}h1{font-size:24px}section{margin-bottom:24px}h2{font-size:20px}article{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{margin:0}figcaption{padding:8px 0}img{display:block;width:100%;border:1px solid #d7e5f7;border-radius:12px;box-sizing:border-box}</style><h1>BlueBook atmosphere · 1440 × 900 · trước / sau</h1>${views.map(view => `<section><h2>${view.toUpperCase()}</h2><article>${['before','after'].map(mode => `<figure><figcaption>${mode === 'before' ? 'Trước' : 'Sau'}</figcaption><img src="${mode}-${view}-1440.png"></figure>`).join('')}</article></section>`).join('')}</html>`;
fs.writeFileSync(path.join(out, 'comparison.html'), html);
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1800, height: 1100 } });
    await page.goto('file:///' + path.join(out, 'comparison.html').replaceAll('\\', '/'));
    await page.locator('img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
    await page.screenshot({ path: path.join(out, 'comparison.png'), fullPage: true });
    console.log('Saved six paired before/after views: qa-artifacts/atmosphere/comparison.html and comparison.png');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
