import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { OrdersService } from './orders.service';
import { calculatePricing, PromotionRule } from './pricing';
import { BadRequestException } from '@nestjs/common';

const user:any={id:1,role:'customer'};
const items=[{bookId:1,quantity:1},{bookId:2,quantity:1}];
const books=[{id:1,title:'A',price:'200000',stock:10,category_id:1},{id:2,title:'B',price:'100000',stock:10,category_id:2}];
function promotion(id:number,changes:any={}){
 return {id,code:`CODE${id}`,name:`Voucher ${id}`,discount_type:'percentage',discount_value:'20',maximum_discount:'30000',minimum_order_amount:'0',usage_limit_total:50,usage_limit_per_user:3,scope:'order',is_active:true,start_at:new Date(Date.now()-60000),end_at:new Date(Date.now()+3600000+id*1000),total_usage:0,user_usage:0,book_ids:[],category_ids:[],...changes};
}
function harness(promotions:any[],vipPercent=0,eligibleTier=true,savedIds=promotions.map(p=>p.id)){
 const writes:string[]=[];
 const db:any={query:async(sql:string,params:any[]=[])=>{
  if(sql.includes('FROM bluk_wallets'))return {rows:[]};
  if(sql.includes('FROM books b JOIN categories c'))return {rows:books,rowCount:books.length};
  if(sql.includes('FROM user_vouchers uv'))return {rows:promotions.filter(p=>savedIds.includes(p.id)).map(p=>({promotionId:p.id,code:p.code,name:p.name,description:'',discountType:p.discount_type,discountValue:Number(p.discount_value),maximumDiscount:p.maximum_discount===null?null:Number(p.maximum_discount),minimumOrderAmount:Number(p.minimum_order_amount),scope:p.scope,startAt:p.start_at,endAt:p.end_at,isActive:p.is_active,perUserLimit:p.usage_limit_per_user,totalLimit:p.usage_limit_total,requiredTierName:'Gold',usedByUser:p.user_usage,usedTotal:p.total_usage}))};
  if(sql.includes('FROM promotions p LEFT JOIN promotion_books'))return {rows:promotions.filter(p=>p.code===params[0])};
  writes.push(sql);throw new Error(`Unexpected query ${sql}`);
 }};
 const vip:any={pricingRule:async()=>({tierCode:'GOLD',tierName:'Gold',tierLevel:2,discountPercentHundredths:vipPercent}),assertPromotionEligibility:async()=>{if(!eligibleTier)throw new BadRequestException({code:'PROMOTION_VIP_TIER_REQUIRED',message:'Gold required'})}};
 return {service:new OrdersService(db,{} as any,{} as any,{} as any,vip,{} as any,{} as any),writes};
}
const businessCode=(code:string)=>(error:any)=>error.getResponse().code===code;
for(const used of [0,1,2,3])test(`per-user ${used}/3 with global 49/50`,async()=>{
 const {service}=harness([promotion(1,{user_usage:used,total_usage:49})]);
 if(used===3)await assert.rejects(service.quote(user,{items,voucherCode:'CODE1'}),businessCode('PROMOTION_USER_LIMIT_REACHED'));
 else assert.ok((await service.quote(user,{items,voucherCode:'CODE1'})).promotion);
});
test('global 50/50 rejects everyone regardless of remaining personal uses',async()=>{
 for(const used of [0,1,2,3]){
  const {service}=harness([promotion(1,{user_usage:used,total_usage:50})]);
  await assert.rejects(service.quote(user,{items,voucherCode:'CODE1'}),businessCode('PROMOTION_USAGE_LIMIT_REACHED'));
  const [candidate]=await service.voucherCandidates(user,{items});
  assert.equal(candidate.eligible,false);assert.equal(candidate.reasonCode,'PROMOTION_USAGE_LIMIT_REACHED');assert.equal(candidate.status,'exhausted');
 }
});
for(const scope of ['book','category'])test(`${scope} scope requires every line`,async()=>{
 const target=scope==='book'?'book_ids':'category_ids';
 const {service}=harness([promotion(1,{scope,[target]:[1,2]})]);
 assert.ok((await service.quote(user,{items,voucherCode:'CODE1'})).promotion);
 const mismatch=harness([promotion(1,{scope,[target]:[1]})]);
 await assert.rejects(mismatch.service.quote(user,{items,voucherCode:'CODE1'}),businessCode('PROMOTION_SCOPE_MISMATCH'));
 assert.equal((await mismatch.service.voucherCandidates(user,{items}))[0].reasonCode,'PROMOTION_SCOPE_MISMATCH');
});
test('order scope accepts mixed categories',async()=>{assert.equal((await harness([promotion(1)]).service.quote(user,{items,voucherCode:'CODE1'})).promotionDiscount,30000)});
test('candidates sort real benefit after VIP, cap and fixed pricing; quote parity',async()=>{
 const promotions=[promotion(1),promotion(2,{discount_type:'fixed',discount_value:'50000',maximum_discount:null}),promotion(3,{discount_value:'15',maximum_discount:null}),promotion(4,{minimum_order_amount:'400000'})];
 const {service,writes}=harness(promotions,1000);
 const base=await service.quote(user,{items});const candidates=await service.voucherCandidates(user,{items});
 assert.deepEqual(candidates.map(c=>c.promotionId),[2,3,1,4]);
 assert.deepEqual(candidates.slice(0,3).map(c=>c.estimatedSavings),[45000,40500,27000]);
 for(const candidate of candidates.filter(c=>c.eligible))assert.equal(candidate.estimatedSavings,base.finalTotal-(await service.quote(user,{items,voucherCode:candidate.code})).finalTotal);
 assert.equal(candidates[3].reasonCode,'PROMOTION_MINIMUM_NOT_MET');assert.match(candidates[3].reasonMessage!,/100\.000/);assert.equal(writes.length,0);
});
test('ties sort expiration then ID; unlimited personal use stays null',async()=>{
 const end=new Date(Date.now()+3600000);const {service}=harness([promotion(3,{end_at:end}),promotion(2,{end_at:end}),promotion(1,{end_at:new Date(end.getTime()+1000),usage_limit_per_user:null})]);
 const rows=await service.voucherCandidates(user,{items});assert.deepEqual(rows.map(row=>row.promotionId),[2,3,1]);assert.equal(rows[2].remainingByUser,null);
});
test('scope rejection does not mutate pricing inputs',()=>{
 const rule:PromotionRule={id:1,code:'A',name:'A',discountType:'fixed',discountValueHundredths:50000,maximumDiscount:null,minimumOrderAmount:0,scope:'book',bookIds:[1],categoryIds:[]};
 const lines=books.map(book=>({bookId:book.id,categoryId:book.category_id,unitPrice:Number(book.price),quantity:1}));
 const before=JSON.stringify(lines);assert.throws(()=>calculatePricing(lines,rule),/PROMOTION_SCOPE_MISMATCH/);assert.equal(JSON.stringify(lines),before);
});
for(const [changes,code] of [[{is_active:false},'PROMOTION_INACTIVE'],[{end_at:new Date(Date.now()-1000)},'PROMOTION_EXPIRED'],[{start_at:new Date(Date.now()+600000)},'PROMOTION_NOT_STARTED']] as const)test(`candidate reason ${code}`,async()=>{
 const [candidate]=await harness([promotion(1,changes)]).service.voucherCandidates(user,{items});assert.equal(candidate.eligible,false);assert.equal(candidate.reasonCode,code);assert.ok(candidate.reasonMessage);
});
test('membership candidate reason and global exhaustion precedence',async()=>{
 const [member]=await harness([promotion(1)],0,false).service.voucherCandidates(user,{items});assert.equal(member.reasonCode,'PROMOTION_VIP_TIER_REQUIRED');assert.match(member.reasonMessage!,/Gold/);
 const [global]=await harness([promotion(1,{total_usage:50})],0,false).service.voucherCandidates(user,{items});assert.equal(global.reasonCode,'PROMOTION_USAGE_LIMIT_REACHED');
});
test('unsaved direct code works without becoming a saved candidate',async()=>{
 const {service,writes}=harness([promotion(1)],0,true,[]);assert.deepEqual(await service.voucherCandidates(user,{items}),[]);assert.ok((await service.quote(user,{items,voucherCode:'CODE1'})).promotion);assert.equal(writes.length,0);
});
