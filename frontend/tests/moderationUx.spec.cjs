const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const ts=require('typescript');
function load(relative){const file=path.resolve(__dirname,relative),loaded=new Module(file,module);loaded._compile(ts.transpile(fs.readFileSync(file,'utf8'),{module:ts.ModuleKind.CommonJS}),file);return loaded.exports}
const {voucherModalReducer,emptyVoucherModal,createVoucherModalSession}=load('../src/features/store/voucherPickerState.ts');
const {voucherAllowanceLabel}=load('../src/features/store/voucherAllowance.ts');
const {withdrawalCode,withdrawalCounts,withdrawalRows}=load('../src/admin/withdrawalPresentation.ts');

test('voucher allowance displays backend remaining values and omits unlimited counts',()=>{
 assert.equal(voucherAllowanceLabel({perUserLimit:2,usedByUser:0,remainingByUser:2}),'×2');
 assert.equal(voucherAllowanceLabel({perUserLimit:2,usedByUser:1,remainingByUser:1}),'Còn 1/2 lượt');
 assert.equal(voucherAllowanceLabel({perUserLimit:2,usedByUser:2,remainingByUser:0}),'Còn 0/2 lượt');
 assert.equal(voucherAllowanceLabel({perUserLimit:null,usedByUser:5,remainingByUser:null}),null);
});
test('inline voucher error persists across checking and list errors until edited or reset',()=>{
 let state=voucherModalReducer(emptyVoucherModal,{type:'edit',value:'TRANG1'});
 state=voucherModalReducer(state,{type:'codeError',value:'Bạn đã sử dụng hết số lượt cho mã này.'});
 state=voucherModalReducer(state,{type:'checking',value:true});
 state=voucherModalReducer(state,{type:'actionError',value:'Không tải được danh sách'});
 state=voucherModalReducer(state,{type:'checking',value:false});
 assert.equal(state.draft,'TRANG1');assert.match(state.codeError,/hết số lượt/);
 const edited=voucherModalReducer(state,{type:'edit',value:'TRANG2'});assert.equal(edited.codeError,'');assert.equal(edited.draft,'TRANG2');
 const reset=voucherModalReducer(state,{type:'reset'});assert.deepEqual(reset,emptyVoucherModal);
 // The modal has no applied checkout code field to reset.
 assert.ok(!Object.hasOwn(reset,'appliedCode'));
});
test('closing and reopening voucher modal rejects old success/error/finally responses',()=>{
 const session=createVoucherModalSession();session.reset();const old=session.capture();assert.ok(old());
 session.reset();assert.equal(old(),false);session.reset();const fresh=session.capture();assert.equal(old(),false);assert.ok(fresh());
});
test('removing an applied code does not clear an unrelated failed draft',()=>{
 const state={...emptyVoucherModal,draft:'OTHER',codeError:'Invalid'};
 assert.deepEqual(voucherModalReducer(state,{type:'clearAppliedDraft',code:'OLD'}),state);
});
const fixtures=[
 {id:1,status:'pending',customer_name:'Minh',email:'minh@test.local',requested_at:'2026-10-01T10:00:00Z'},
 {id:2,status:'completed',customer_name:'Trang',email:'trang@test.local',requested_at:'2026-10-02T10:00:00Z'},
 {id:3,status:'pending',customer_name:'Trang',email:'trang@test.local',requested_at:'2026-10-03T10:00:00Z'},
 {id:4,status:'rejected',customer_name:'Lan',email:'lan@test.local',requested_at:'2026-10-04T10:00:00Z'}
];
test('withdrawal tabs count all statuses and default pending list sorts newest',()=>{
 assert.deepEqual(withdrawalCounts(fixtures),{pending:2,completed:1,rejected:1});
 assert.deepEqual(withdrawalRows(fixtures,'pending','','newest').map(row=>row.id),[3,1]);
 assert.deepEqual(withdrawalRows(fixtures,'pending','','oldest').map(row=>row.id),[1,3]);
 assert.equal(fixtures[0].id,1);assert.equal(withdrawalCode(3),'WD0003');
});
test('withdrawal search matches code, customer or email within selected status',()=>{
 for(const q of ['wd0003','Trang','TRANG@TEST.LOCAL'])assert.deepEqual(withdrawalRows(fixtures,'pending',q,'newest').map(row=>row.id),[3]);
 assert.deepEqual(withdrawalRows(fixtures,'pending','unknown','newest'),[]);
});
test('normal admin review moderation has no hard-delete action or API call',()=>{
 const source=fs.readFileSync(path.resolve(__dirname,'../src/admin/pages/ReviewsPage.tsx'),'utf8');
 assert.doesNotMatch(source,/deleteReview|Trash2|method:\s*['"]DELETE/);
 assert.match(source,/setReviewVisibility/);assert.match(source,/<Modal/);
});
