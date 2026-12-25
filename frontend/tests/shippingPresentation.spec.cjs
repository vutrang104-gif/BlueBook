const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const saved = { '.ts':require.extensions['.ts'], '.tsx':require.extensions['.tsx'] };
const compile = (module,file) => module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText,file);
let presentation, ShipmentTimeline, ApiError, api, adminApi;
try {
  require.extensions['.ts']=compile;require.extensions['.tsx']=compile;
  presentation=require('../src/features/shipping/shippingPresentation.ts');
  ({ShipmentTimeline}=require('../src/features/shipping/ShipmentTimeline.tsx'));
  ({ApiError}=require('../src/services/ApiError.ts'));
  ({api}=require('../src/services/api.ts'));({adminApi}=require('../src/admin/api.ts'));
} finally {for(const [extension,handler] of Object.entries(saved)){if(handler)require.extensions[extension]=handler;else delete require.extensions[extension];}}
const shipment = statuses => ({provider:'standalone-mock',trackingCode:'BB-TEST-TRACKING',status:statuses.at(-1),createdAt:'2026-10-17T01:00:00Z',updatedAt:'2026-10-17T02:00:00Z',events:statuses.map((status,i)=>({status,description:null,occurredAt:new Date(Date.UTC(2026,9,17,1,i)).toISOString()}))});
const render = value => renderToStaticMarkup(React.createElement(ShipmentTimeline,{shipment:value}));

test('all seven shipping statuses have centralized Vietnamese labels independent of order/refund status',()=>{
  assert.deepEqual(presentation.shippingLabels,{
    CREATED:'Đã tạo vận đơn',PICKED_UP:'Đơn vị vận chuyển đã nhận hàng',IN_TRANSIT:'Đang vận chuyển',OUT_FOR_DELIVERY:'Đang giao hàng',
    DELIVERED:'Giao hàng thành công',DELIVERY_FAILED:'Giao hàng chưa thành công',RETURNED:'Đã hoàn hàng',
  });
});
test('CREATED shipment shows selectable tracking text and only its actual event',()=>{
  const html=render(shipment(['CREATED']));assert.match(html,/BB-TEST-TRACKING/);assert.match(html,/Mock Shipping/);
  assert.equal((html.match(/<li /g)||[]).length,1);assert.doesNotMatch(html,/Đang vận chuyển|Đang giao hàng|Giao hàng thành công/);
});
test('full actual shipping timeline renders every stage in chronological order',()=>{
  const statuses=['CREATED','PICKED_UP','IN_TRANSIT','OUT_FOR_DELIVERY','DELIVERED'];
  const value=shipment(statuses);value.events.reverse();
  assert.deepEqual(presentation.orderedShippingEvents(value).map(e=>e.status),statuses);
  const html=render(value);assert.equal((html.match(/<li /g)||[]).length,5);assert.match(html,/data-tone="success"/);
});
test('retry history preserves repeated OUT_FOR_DELIVERY around failure and eventual success',()=>{
  const statuses=['CREATED','PICKED_UP','IN_TRANSIT','OUT_FOR_DELIVERY','DELIVERY_FAILED','OUT_FOR_DELIVERY','DELIVERED'];
  const value=shipment(statuses);assert.deepEqual(presentation.orderedShippingEvents(value).map(e=>e.status),statuses);
  const html=render(value);assert.equal((html.match(/<li /g)||[]).length,7);assert.equal((html.match(/<strong>Đang giao hàng<\/strong>/g)||[]).length,2);
});
test('failure/return explanations never claim cancellation or refund',()=>{
  for(const status of ['DELIVERY_FAILED','RETURNED']) {
    const html=render(shipment(['CREATED',status]));assert.match(html,new RegExp(presentation.shippingExplanation(status)));
    assert.doesNotMatch(html,/đã hoàn tiền|đã hủy|được hoàn tiền/i);
  }
});
test('invalid timestamps show an explicit fallback and omit invalid datetime attributes',()=>{
  const value=shipment(['CREATED']);value.events[0].occurredAt='not-a-date';
  assert.equal(presentation.shippingDate('not-a-date'),'Thời gian chưa xác định');
  const html=render(value);assert.match(html,/Thời gian chưa xác định/);assert.doesNotMatch(html,/dateTime="not-a-date"|datetime="not-a-date"|Invalid Date/);
});
test('only approved orders expose create; known unpaid online payment disables with explanation',()=>{
  for(const status of ['pending','cancelled','rejected','completed'])assert.equal(presentation.shipmentCreateHint({status,payment_method:'cod',payment:null}).show,false);
  assert.deepEqual(presentation.shipmentCreateHint({status:'approved',payment_method:'cod',payment:{status:'unpaid'}}),{show:true,disabled:false,reason:''});
  for(const status of ['unpaid','pending','failed','expired','cancelled']) {
    const hint=presentation.shipmentCreateHint({status:'approved',payment_method:'payos',payment:{status}});assert.equal(hint.disabled,true);assert.match(hint.reason,/thanh toán thành công/);
  }
});
test('paid or ambiguous approved online data leaves authoritative eligibility to backend',()=>{
  for(const payment of [null,{status:'paid'}])assert.equal(presentation.shipmentCreateHint({status:'approved',payment_method:'payos',payment}).disabled,false);
});
test('known no-shipment 404 is neutral; missing/foreign order and auth failure stay distinct',()=>{
  assert.deepEqual(presentation.shippingReadFailure(new ApiError('Shipment not found',404)),{kind:'empty',message:''});
  assert.equal(presentation.shippingReadFailure(new ApiError('Order not found',404)).kind,'orderMissing');
  assert.equal(presentation.shippingReadFailure(new ApiError('Please sign in',401)).kind,'unauthorized');
  assert.equal(presentation.shippingReadFailure(new ApiError('Not allowed',403)).kind,'unauthorized');
});
test('shipping unavailable and create business/provider failures use safe, actionable feedback',()=>{
  const privateValue='sensitive-provider-response';
  assert.equal(presentation.shippingReadFailure(new Error(privateValue)).kind,'unavailable');
  assert.match(presentation.shippingCreateFailure(new ApiError(privateValue,400)),/điều kiện thanh toán/);
  assert.match(presentation.shippingCreateFailure(new ApiError(privateValue,409)),/cập nhật trạng thái/);
  for(const status of [400,401,404,409,502,503])assert.doesNotMatch(presentation.shippingCreateFailure(new ApiError(privateValue,status)),new RegExp(privateValue));
});
test('customer/admin shipping clients use only existing authenticated BlueBook routes',async()=>{
  const original=global.fetch,calls=[];
  global.fetch=async(url,init)=>{calls.push({url,init});return new Response(JSON.stringify(shipment(['CREATED'])),{status:200});};
  try {
    await api.orderShipping(42);await adminApi.orderShipment(42);await adminApi.createOrderShipment(42);
    assert.deepEqual(calls.map(c=>c.url),['/api/orders/42/shipping','/api/admin/orders/42/shipment','/api/admin/orders/42/shipment']);
    assert.equal(calls[2].init.method,'POST');assert.ok(calls.every(c=>c.init.credentials==='include'));
    assert.ok(calls.every(c=>![...new Headers(c.init.headers).keys()].some(k=>/api-key|webhook/i.test(k))));
  } finally {global.fetch=original;}
});
