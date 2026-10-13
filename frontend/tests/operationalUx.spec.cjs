const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const ts=require('typescript');
function load(relative){const file=path.resolve(__dirname,relative),loaded=new Module(file,module);loaded._compile(ts.transpile(fs.readFileSync(file,'utf8'),{module:ts.ModuleKind.CommonJS}),file);return loaded.exports}
const {withdrawalRows,withdrawalCounts,withdrawalDateValidation}=load('../src/admin/withdrawalPresentation.ts');
const {dashboardWorkItems,dashboardDestinations}=load('../src/admin/dashboardPresentation.ts');
const rows=[
 {id:1,status:'pending',customer_name:'Minh',email:'minh@test.local',requested_at:'2026-10-01T16:59:59.999Z'},
 {id:2,status:'pending',customer_name:'Trang',email:'trang@test.local',requested_at:'2026-10-01T17:00:00.000Z'},
 {id:3,status:'completed',customer_name:'Trang',email:'trang@test.local',requested_at:'2026-10-02T16:59:59.999Z'},
 {id:4,status:'pending',customer_name:'Trang',email:'trang@test.local',requested_at:'2026-10-02T17:00:00.000Z'},
 {id:5,status:'rejected',customer_name:'Lan',email:'lan@test.local',requested_at:'2026-10-03T10:00:00.000Z'}
];
const ids=list=>list.map(row=>row.id);
test('withdrawal date from-only includes start-of-day and excludes the previous day',()=>{
 assert.deepEqual(ids(withdrawalRows(rows,'pending','','newest',{from:'2026-10-02'})),[4,2]);
});
test('withdrawal date to-only includes the full end day in Vietnam time',()=>{
 assert.deepEqual(ids(withdrawalRows(rows,'pending','','oldest',{to:'2026-10-02'})),[1,2]);
 assert.deepEqual(ids(withdrawalRows(rows,'completed','','newest',{to:'2026-10-02'})),[3]);
});
test('withdrawal same-day range combines with status and search and updates all tab counts',()=>{
 const range={from:'2026-10-02',to:'2026-10-02'};
 assert.deepEqual(ids(withdrawalRows(rows,'pending','trang','newest',range)),[2]);
 assert.deepEqual(ids(withdrawalRows(rows,'completed','trang@test.local','newest',range)),[3]);
 assert.deepEqual(withdrawalRows(rows,'rejected','', 'newest',range),[]);
 assert.deepEqual(withdrawalCounts(rows,'Trang',range),{pending:1,completed:1,rejected:0});
});
test('withdrawal range preserves sorting, source data and resetting to unfiltered dates',()=>{
 const range={from:'2026-10-01',to:'2026-10-03'};
 assert.deepEqual(ids(withdrawalRows(rows,'pending','','newest',range)),[4,2,1]);
 assert.deepEqual(ids(withdrawalRows(rows,'pending','','oldest',range)),[1,2,4]);
 assert.deepEqual(ids(rows),[1,2,3,4,5]);
 assert.deepEqual(ids(withdrawalRows(rows,'pending','','newest',{from:'',to:''})),[4,2,1]);
 assert.equal(withdrawalDateValidation({from:'2026-10-03',to:'2026-10-02'}),'Từ ngày không được sau Đến ngày.');
 assert.equal(withdrawalDateValidation({from:'2026-10-02',to:'2026-10-02'}),'');
});
test('dashboard work queue uses real actionable counts and valid filtered module destinations',()=>{
 const work=dashboardWorkItems({pending_orders:22,low_stock_books:4,pending_withdrawals:2,customers:99,realized_revenue:500000});
 assert.deepEqual(work.map(item=>item.count),[22,4,2]);
 assert.deepEqual(work.map(item=>item.to),['/admin/orders?status=pending','/admin/inventory?stock=attention','/admin/withdrawals?status=pending']);
 assert.equal(dashboardDestinations.approved,'/admin/orders?status=approved');
 assert.equal(dashboardDestinations.customers,'/admin/users?role=customer');
 assert.equal(dashboardDestinations.revenue,'/admin/revenue');
});
test('dashboard queue hides zero work and keeps KPI totals outside tasks',()=>{
 assert.deepEqual(dashboardWorkItems({pending_orders:0,low_stock_books:0,pending_withdrawals:0}),[]);
 assert.equal(dashboardWorkItems({pending_orders:0,low_stock_books:1,pending_withdrawals:0}).length,1);
});
