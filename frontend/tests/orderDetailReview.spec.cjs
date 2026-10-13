const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
const {StaticRouter}=require('react-router-dom/server');
const previous={'.ts':require.extensions['.ts'],'.tsx':require.extensions['.tsx']};
const compile=(module,file)=>module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,target:ts.ScriptTarget.ES2020}}).outputText,file);
let OrderDetailView;
try{require.extensions['.ts']=compile;require.extensions['.tsx']=compile;({OrderDetailView}=require('../src/pages/account/OrderDetailView.tsx'))}finally{
 for(const [extension,handler] of Object.entries(previous)){if(handler)require.extensions[extension]=handler;else delete require.extensions[extension]}
}
const item=(bookId,review)=>({bookId,title:`Book ${bookId}`,quantity:1,price:100000,netLineTotal:100000,promotionDiscountAmount:0,vipDiscountAmount:0,review});
const order={id:1,status:'completed',created_at:'2026-10-06T00:00:00Z',customer_name:'QA',phone:'0123456789',address:'QA address',payment_method:'cod',total:400000,gross_subtotal:400000,promotion_discount:0,vip_discount:0,total_discount:0,items:[item(1,{rating:4,canEdit:true}),item(2,{rating:5,canEdit:false}),item(3,null),item(null,null)]};
const props=selected=>({selected,error:'',detailLoading:false,cancelling:false,onBack(){},onCancel(){},onRequestCancellation(){},retryPayment:async()=>{},openReview(){},dialogs:null});
function buttons(node,result=[]){React.Children.forEach(node,child=>{if(!React.isValidElement(child))return;if(child.type==='button')result.push(child);buttons(child.props.children,result)});return result}
test('completed order detail shows one review state/action per existing book without duplicate sections',()=>{
 const markup=renderToStaticMarkup(React.createElement(StaticRouter,null,React.createElement(OrderDetailView,props(order))));
 assert.equal((markup.match(/class="order-product-review-state"/g)||[]).length,3);
 for(const label of ['Sửa đánh giá','Xem đánh giá','Đánh giá'])assert.equal((markup.match(new RegExp(`>${label}</button>`,'g'))||[]).length,1);
 assert.equal((markup.match(/>Đã đánh giá</g)||[]).length,2);assert.equal((markup.match(/>Chưa đánh giá</g)||[]).length,1);
 assert.doesNotMatch(markup,/account-submitted-reviews|Đánh giá của bạn|Đánh giá sản phẩm|Đã khóa|Đã chỉnh sửa/);
 assert.match(markup,/href="\/books\/1"/);
});
test('each review action targets its own book and noncompleted orders expose no review action',()=>{
 const called=[],config={...props(order),openReview:(_order,id)=>called.push(id)};
 for(const button of buttons(OrderDetailView(config)).filter(button=>['Sửa đánh giá','Xem đánh giá','Đánh giá'].includes(button.props.children)))button.props.onClick();
 assert.deepEqual(called,[1,2,3]);
 const markup=renderToStaticMarkup(React.createElement(StaticRouter,null,React.createElement(OrderDetailView,props({...order,status:'pending'}))));
 assert.doesNotMatch(markup,/order-product-review-state|>Xem đánh giá<|>Sửa đánh giá</);
 assert.match(markup,/Hủy đơn/);
});
