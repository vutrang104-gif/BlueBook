const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const ts=require('typescript');
const file=path.resolve(__dirname,'../src/admin/inventoryValidation.ts');
const loaded=new Module(file,module);loaded._compile(ts.transpile(fs.readFileSync(file,'utf8'),{module:ts.ModuleKind.CommonJS}),file);
const {validateAdjustment,validateThreshold}=loaded.exports;
test('reason validates trimmed length before submission',()=>{
 for(const reason of ['   ',' x '])assert.ok(validateAdjustment('restock',1,5,reason).reasonError);
 assert.equal(validateAdjustment('restock',1,5,' ab ').reasonError,'');
 assert.ok(validateAdjustment('restock',1,5,'x'.repeat(501)).reasonError);
 assert.ok(validateAdjustment('restock',1,5,'😀').reasonError);
});
test('restock and manual adjustments preserve nonnegative integer stock',()=>{
 for(const delta of [0,-1,1.5,NaN])assert.ok(validateAdjustment('restock',delta,5,'OK').deltaError);
 assert.equal(validateAdjustment('restock',1,5,'OK').deltaError,'');
 for(const delta of [0,-6,1.5])assert.ok(validateAdjustment('manual_adjustment',delta,5,'OK').deltaError);
 assert.equal(validateAdjustment('manual_adjustment',-5,5,'OK').deltaError,'');
});
test('threshold accepts inclusive bounds and rejects empty/noninteger input',()=>{
 for(const value of [0,100000])assert.equal(validateThreshold(value),'');
 for(const value of [-1,100001,NaN,1.5])assert.ok(validateThreshold(value));
});
