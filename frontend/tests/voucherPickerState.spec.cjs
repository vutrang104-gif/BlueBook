const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const ts=require('typescript');
const file=path.resolve(__dirname,'../src/features/store/voucherPickerState.ts');
const loaded=new Module(file,module);loaded._compile(ts.transpile(fs.readFileSync(file,'utf8'),{module:ts.ModuleKind.CommonJS}),file);
const {checkoutVoucherCandidates,voucherCodeValidation}=loaded.exports;
const now=Date.parse('2026-10-05T00:00:00Z');
function candidate(id,changes={}){return {promotionId:id,status:'active',eligible:true,reasonCode:null,endAt:new Date(now+3600000).toISOString(),perUserLimit:3,remainingByUser:2,usedByUser:1,estimatedSavings:50000,...changes}}

test('checkout removes only expired vouchers and retains unavailable vouchers before expiration',()=>{
 const wallet=[candidate(1),...['expired','disabled','exhausted','user_exhausted'].map((status,index)=>candidate(index+2,{status,eligible:false}))];
 assert.deepEqual(checkoutVoucherCandidates(wallet,now),[wallet[0],wallet[2],wallet[3],wallet[4]]);
 assert.equal(wallet.length,5);
});
test('cart-specific scope, spend, membership and scheduled reasons remain visible',()=>{
 const wallet=['PROMOTION_SCOPE_MISMATCH','PROMOTION_MINIMUM_NOT_MET','PROMOTION_VIP_TIER_REQUIRED','PROMOTION_NOT_STARTED'].map((reasonCode,index)=>candidate(index+1,{eligible:false,reasonCode,status:index===3?'scheduled':'active'}));
 assert.deepEqual(checkoutVoucherCandidates(wallet,now),wallet);
});
test('only expiration hides a voucher regardless of its other availability reasons',()=>{
 const expired=candidate(1,{reasonCode:'PROMOTION_EXPIRED',eligible:false});
 const unavailable=['PROMOTION_INACTIVE','PROMOTION_USAGE_LIMIT_REACHED','PROMOTION_USER_LIMIT_REACHED','PROMOTION_INVALID'].map((reasonCode,index)=>candidate(index+2,{reasonCode,eligible:false}));
 unavailable.push(candidate(11,{remainingByUser:0,eligible:false}));
 const expiredByClock=candidate(12,{endAt:new Date(now).toISOString()});
 const expiredAfterQuota=candidate(13,{status:'user_exhausted',eligible:false,remainingByUser:0,endAt:new Date(now-1).toISOString()});
 assert.deepEqual(checkoutVoucherCandidates([expired,...unavailable,expiredByClock,expiredAfterQuota],now),unavailable);
});
test('previous use with remaining allowance and unlimited use stay available',()=>{
 const wallet=[candidate(1),candidate(2,{perUserLimit:null,remainingByUser:null,usedByUser:20})];
 assert.deepEqual(checkoutVoucherCandidates(wallet,now),wallet);
});
test('filter preserves authoritative saving and expiration order',()=>{
 const sorted=[candidate(4,{estimatedSavings:60000}),candidate(3,{status:'expired'}),candidate(2,{estimatedSavings:40000}),candidate(1,{eligible:false,reasonCode:'PROMOTION_MINIMUM_NOT_MET',estimatedSavings:0})];
 assert.deepEqual(checkoutVoucherCandidates(sorted,now).map(voucher=>voucher.promotionId),[4,2,1]);
});
test('empty direct code produces local feedback without accepting a base-only quote',()=>{
 assert.ok(voucherCodeValidation(''));assert.ok(voucherCodeValidation('   '));assert.equal(voucherCodeValidation(' SAVE10 '),'');
});
