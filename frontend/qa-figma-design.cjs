const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const output = path.join(__dirname, 'qa-artifacts/figma-design');
const base = process.env.BLUEBOOK_QA_URL || 'http://127.0.0.1:5173';
async function main() {
  fs.mkdirSync(output, {recursive:true});
  const browser = await chromium.launch({headless:true, executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error=>errors.push(error.message));
    const reports=[];
    for(const width of [1122,1440,1024,768,390,360]) {
      await page.setViewportSize({width,height:900});
      for(const [route,name] of [['/','home'],['/books','catalog']]) {
        await page.goto(base+route, {waitUntil:'domcontentloaded'});
        await page.evaluate(()=>document.fonts.ready);
        await page.waitForTimeout(700);
        await page.evaluate(async()=>{await Promise.all(Array.from(document.images).map(img=>{img.loading='eager';return img.decode().catch(()=>{});}));});
        const report = await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,brokenAssets:Array.from(document.images).filter(img=>img.src.includes('/figma-assets/')&&!img.naturalWidth).map(img=>img.src),heading:document.querySelector('h1')?.textContent}));
        reports.push({route,width,...report});
        await page.screenshot({path:path.join(output,`${name}-${width}.png`),fullPage:true});
        assert(!report.overflow, `Horizontal overflow: ${route} at ${width}`);
        assert.equal(report.brokenAssets.length,0,`Broken Figma artwork: ${route}`);
      }
    }
    await page.setViewportSize({width:390,height:844});
    await page.goto(base);
    await page.getByRole('button',{name:'Điều hướng chính'}).click();
    await assert.equal(await page.locator('#primary-navigation').isVisible(),true);
    await page.keyboard.press('Escape');
    await assert.equal(await page.locator('#primary-navigation').isVisible(),false);
    await page.getByRole('textbox',{name:'Tìm sách hoặc tác giả',exact:true}).fill('BlueBook');
    await page.locator('.header-search').press('Enter');
    await page.waitForURL('**/books?q=BlueBook');
    assert.equal(await page.getByRole('textbox',{name:'Tìm trong tủ sách'}).inputValue(),'BlueBook');
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(output,'report.json'),JSON.stringify({reports,errors,checks:['mobile menu + Escape','global search URL + catalog state']},null,2));
    console.log(JSON.stringify({screenshots:reports.length,reports,errors},null,2));
  } finally { await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
