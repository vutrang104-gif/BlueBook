import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { ReviewsService } from './reviews.service';

function harness(){
 let review:any=null;const statements:string[]=[];
 const db:any={query:async(sql:string,values:any[]=[])=>{
  statements.push(sql);
  if(sql.startsWith('SELECT id FROM books'))return {rows:[{id:1}]};
  if(sql.includes('SELECT EXISTS'))return {rows:[{eligible:true}]};
  if(sql.startsWith('INSERT INTO reviews')){if(review)throw {code:'23505'};review={id:1,userId:values[0],rating:values[2],comment:values[3],editCount:0,canEdit:true};return {rows:[{id:1}]}}
  if(sql.startsWith('UPDATE reviews')){
   assert.match(sql,/AND edit_count=0/);assert.match(sql,/edit_count=edit_count\+1/);
   if(!review||review.userId!==values[3]||review.editCount!==0)return {rows:[]};
   review={...review,rating:values[0],comment:values[1],editCount:1,canEdit:false};return {rows:[{id:1}]};
  }
  if(sql.startsWith('DELETE FROM reviews')){const rows=review?[{id:1}]:[];review=null;return {rows}}
  if(sql.includes('FROM reviews r JOIN users'))return {rows:review&&review.userId===values[1]?[{...review}]:[]};
  throw new Error(sql);
 }};
 return {service:new ReviewsService(db),statements};
}
const user:any={id:1,role:'customer'};
const code=(expected:string)=>(error:any)=>error.getResponse().code===expected;
test('create, first edit, lock, deletion rejection and admin moderation',async()=>{
 const {service,statements}=harness();const created=await service.create(1,{rating:5},user);assert.equal(created.editCount,0);
 const edited=await service.update(created.id,{rating:4,comment:' Changed '},user);assert.equal(edited.editCount,1);assert.equal(edited.canEdit,false);assert.equal(edited.comment,'Changed');
 await assert.rejects(service.update(created.id,{rating:3},user),code('REVIEW_EDIT_LIMIT_REACHED'));
 await assert.rejects(service.remove(created.id,user),code('REVIEW_DELETE_NOT_ALLOWED'));
 assert.equal(statements.filter(sql=>sql.startsWith('DELETE')).length,0);
 await assert.rejects(service.create(1,{rating:5},user),code('REVIEW_ALREADY_EXISTS'));
 assert.deepEqual(await service.adminRemove(created.id),{success:true});
});
test('two concurrent service edits have one winner',async()=>{
 const {service}=harness();const created=await service.create(1,{rating:5},user);
 const results=await Promise.allSettled([service.update(created.id,{rating:4},user),service.update(created.id,{rating:3},user)]);
 assert.equal(results.filter(result=>result.status==='fulfilled').length,1);
 const failed=results.find(result=>result.status==='rejected') as PromiseRejectedResult;assert.equal(failed.reason.getResponse().code,'REVIEW_EDIT_LIMIT_REACHED');
});
test('non-owner edit remains a not-found response',async()=>{const {service}=harness();await service.create(1,{rating:5},user);await assert.rejects(service.update(1,{rating:2},{...user,id:2}), (error:any)=>error.getStatus()===404)});
