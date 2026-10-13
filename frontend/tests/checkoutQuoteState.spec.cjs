const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const ts=require('typescript');
const file=path.resolve(__dirname,'../src/features/store/checkoutQuoteState.ts');
const loaded=new Module(file,module);loaded._compile(ts.transpile(fs.readFileSync(file,'utf8'),{module:ts.ModuleKind.CommonJS}),file);
const {createQuoteSequence,currentQuote}=loaded.exports;
test('cart change immediately hides old discounted quote',()=>{
 const stored={key:'1:1|SAVE|valid',value:{finalTotal:500}};
 assert.equal(currentQuote(stored,'1:1|SAVE|valid').finalTotal,500);
 assert.equal(currentQuote(stored,'1:2|SAVE|valid'),null);
 assert.equal(currentQuote(stored,'1:2||valid'),null);
});
test('automatic and explicit applications cannot publish responses for an older cart',()=>{
 const sequence=createQuoteSequence();sequence.setInput('cartA');const automatic=sequence.begin();const explicit=sequence.begin();
 assert.equal(automatic.isCurrent(),false);assert.equal(explicit.isCurrent(),true);
 sequence.setInput('cartB');assert.equal(explicit.isCurrent(),false);
 const fresh=sequence.begin();assert.equal(fresh.isCurrent(),true);
 sequence.invalidate();assert.equal(fresh.isCurrent(),false);
});
test('invalid voucher removal accepts only the fresh base quote',()=>{
 const sequence=createQuoteSequence();sequence.setInput('cartB|SAVE');const invalid=sequence.begin();
 sequence.setInput('cartB|');const base=sequence.begin();assert.equal(invalid.isCurrent(),false);assert.equal(base.isCurrent(),true);
 const fresh={key:'cartB|',value:{finalTotal:1000}};assert.equal(currentQuote(fresh,'cartB|').finalTotal,1000);
});
