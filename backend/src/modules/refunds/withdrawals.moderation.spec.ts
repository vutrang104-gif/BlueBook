import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { RefundsService } from './refunds.service';

function fixture(){
  const withdrawal={id:1,user_id:2,amount:100,status:'pending'};
  const wallet={available:20,reserved:100};
  const events:Array<{type:string;available:number;reserved:number}>=[];
  const statements:string[]=[];
  const client={release(){},async query(sql:string,values:any[]=[]){
    statements.push(sql);
    if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rows:[]};
    if(sql.startsWith('SELECT * FROM withdrawal_requests'))return {rows:[{...withdrawal}]};
    if(sql.startsWith('SELECT user_id FROM refund_wallets'))return {rows:[{user_id:2}]};
    if(sql.startsWith('UPDATE withdrawal_requests')){withdrawal.status=sql.includes("status='completed'")?'completed':'rejected';return {rows:[]}}
    if(sql.startsWith('UPDATE refund_wallets')){wallet.reserved-=Number(values[1]);if(sql.includes('available_balance=available_balance+'))wallet.available+=Number(values[1]);return {rows:[]}}
    if(sql.includes('INSERT INTO refund_wallet_transactions')){const completed=sql.includes('WITHDRAWAL_COMPLETE');events.push({type:completed?'WITHDRAWAL_COMPLETE':'WITHDRAWAL_RELEASE',available:completed?0:Number(values[1]),reserved:Number(values[completed?1:2])});return {rows:[]}}
    throw new Error(`Unexpected fixture query: ${sql}`);
  }};
  return {service:new RefundsService({connect:async()=>client} as any),withdrawal,wallet,events,statements};
}

test('withdrawal completion consumes only reserved funds in a service fixture',async()=>{
  const {service,withdrawal,wallet,events,statements}=fixture();
  await service.reviewWithdrawal(1,'completed','Transferred','BANK-1');
  assert.equal(withdrawal.status,'completed');assert.deepEqual(wallet,{available:20,reserved:0});assert.deepEqual(events,[{type:'WITHDRAWAL_COMPLETE',available:0,reserved:-100}]);
  assert.ok(statements.some(sql=>sql.includes('FOR UPDATE')));assert.equal(statements.at(-1),'COMMIT');
});
test('withdrawal rejection releases reserved funds once in a service fixture',async()=>{
  const {service,withdrawal,wallet,events}=fixture();await service.reviewWithdrawal(1,'rejected','Invalid account','');
  assert.equal(withdrawal.status,'rejected');assert.deepEqual(wallet,{available:120,reserved:0});assert.deepEqual(events,[{type:'WITHDRAWAL_RELEASE',available:100,reserved:-100}]);
});
test('terminal withdrawal requests cannot be completed or rejected a second time',async()=>{
  for(const status of ['completed','rejected'] as const){const {service,wallet,events}=fixture();await service.reviewWithdrawal(1,status,'QA','');const before={...wallet};await service.reviewWithdrawal(1,status==='completed'?'rejected':'completed','Second click','');assert.deepEqual(wallet,before);assert.equal(events.length,1)}
});
