const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),postcss=require('postcss');
const out=path.join(__dirname,'qa-artifacts/visual-audit/measurements');
async function main(){
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 const page=await browser.newPage({viewport:{width:1122,height:900}});
 const books=await(await fetch('http://127.0.0.1:5173/api/books?limit=8')).json();
 const cases=[['/','home'],['/books','catalog'],[`/books/${books.items.find(b=>!b.imageUrl)?.id||books.items[0].id}`,'detail-no-image'],[`/books/${books.items.find(b=>b.imageUrl)?.id||7}`,'detail-image']];
 const selectors=['.brand-icon','.brand-logo','.approved-home-composition','.approved-categories','.header-inner','.header-search','.approved-hero','.approved-hero h1','.approved-hero-art','.home-upcoming','.home-upcoming h2','.home-upcoming>img','.catalog-page','.catalog-hero','.catalog-hero>.wrap','.catalog-category-grid button','.book-cover','.book-info','.detail-layout','.detail-main-image','.detail-placeholder','.detail-placeholder>strong','.detail-cover-zoom','.detail-content','.detail-content h1','.detail-actions','.site-footer','.site-shell'];
 const results=[];
 for(const [route,name]of cases){await page.goto('http://127.0.0.1:5173'+route,{waitUntil:'networkidle'});await page.evaluate(()=>document.fonts.ready);
  const data=await page.evaluate(selectors=>{
   const rules=[];function scan(list,file,conditions=[]){for(const r of list){if(r.cssRules&&!r.selectorText){const condition=r.conditionText||'';if(r.constructor.name==='CSSMediaRule'&&!matchMedia(condition).matches)continue;scan(r.cssRules,file,[...conditions,condition]);}else if(r.selectorText){rules.push({selector:r.selectorText,style:r.style.cssText,file,conditions});}}}
   for(const s of document.styleSheets){try{scan(s.cssRules,s.href||s.ownerNode?.getAttribute('data-vite-dev-id'))}catch{}}
   return Object.fromEntries(selectors.map(selector=>{const e=document.querySelector(selector);if(!e)return[selector,null];const b=e.getBoundingClientRect(),s=getComputedStyle(e);return[selector,{box:b.toJSON(),computed:Object.fromEntries(['width','height','min-width','max-width','position','inset','padding','margin','overflow','transform','font-family','font-size','line-height','font-weight','background','clip-path','border-radius'].map(k=>[k,s.getPropertyValue(k)])),rules:rules.filter(r=>{try{return e.matches(r.selector)}catch{return false}})}]}));
  },selectors);results.push({route,name,data});
 }
 fs.writeFileSync(path.join(out,'css-matched-rules.json'),JSON.stringify(results,null,2));
 const root=path.join(__dirname,'src');const files=[];function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=path.join(d,e.name);if(e.isDirectory())walk(f);else if(f.endsWith('.css'))files.push(f)}}walk(root);
 const stats=files.map(file=>{let ruleCount=0,important=0;const selectors=[],media=[],declarations=[];const ast=postcss.parse(fs.readFileSync(file,'utf8'));ast.walkRules(r=>{ruleCount++;selectors.push({selector:r.selector,line:r.source.start.line})});ast.walkDecls(d=>{if(d.important)important++;if(d.prop.startsWith('--'))declarations.push({prop:d.prop,value:d.value,line:d.source.start.line})});ast.walkAtRules('media',m=>media.push({query:m.params,line:m.source.start.line}));return{file:path.relative(__dirname,file).replaceAll('\\','/'),ruleCount,important,selectors,media,tokens:declarations}});
 fs.writeFileSync(path.join(out,'css-inventory.json'),JSON.stringify(stats,null,2));
 console.log(JSON.stringify(results.map(r=>({name:r.name,logo:r.data['.brand-logo']?.computed,placeholder:r.data['.detail-placeholder']?.computed})),null,2));await browser.close();
}main().catch(e=>{console.error(e);process.exitCode=1});
