import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { validate } from 'class-validator';
import { Pool } from 'pg';
import { SaveReviewDto } from './dto/review.dto';
import { ReviewsService } from './reviews.service';
import type { SessionUser } from '../auth/auth.types';

test('Review / Rating V1 database and service rules', async t => {
  const db=new Pool({connectionString:process.env.DATABASE_URL});
  const service=new ReviewsService(db);
  const key=`review-test-${Date.now()}`;
  const ids:{category?:number;book?:number;user1?:number;user2?:number;orders:number[]}={orders:[]};
  const user=(id:number):SessionUser=>({id,email:`${id}@test.local`,name:'Test',avatarUrl:null,role:'customer',status:'active'});
  const order=async(userId:number,status:string,quantity=1)=>{const o=await db.query(`INSERT INTO orders(user_id,customer_name,phone,address,note,total,status,gross_subtotal,total_discount,promotion_discount_amount,vip_discount_amount) VALUES($1,'Test','0','Test','',100,$2,100,0,0,0) RETURNING id`,[userId,status]);ids.orders.push(o.rows[0].id);await db.query(`INSERT INTO order_items(order_id,book_id,title,price,quantity,gross_line_total,discount_amount,net_line_total,promotion_discount_amount,vip_discount_amount) VALUES($1,$2,'Review test',100,$3,100,0,100,0,0)`,[o.rows[0].id,ids.book,quantity]);return o.rows[0].id};
  const reset=()=>db.query('DELETE FROM reviews WHERE book_id=$1',[ids.book]);
  try {
    ids.category=(await db.query('INSERT INTO categories(name,slug) VALUES($1,$2) RETURNING id',[key,key])).rows[0].id;
    ids.book=(await db.query(`INSERT INTO books(title,author,description,price,stock,category_id) VALUES($1,'Test','',100,10,$2) RETURNING id`,[key,ids.category])).rows[0].id;
    ids.user1=(await db.query(`INSERT INTO users(email,name,role,status) VALUES($1,'Review One','customer','active') RETURNING id`,[`${key}-1@test.local`])).rows[0].id;
    ids.user2=(await db.query(`INSERT INTO users(email,name,role,status) VALUES($1,'Review Two','customer','active') RETURNING id`,[`${key}-2@test.local`])).rows[0].id;
    const u1=user(ids.user1!),u2=user(ids.user2!);

    await t.test('non-purchaser cannot create',async()=>assert.rejects(()=>service.create(ids.book!,{rating:5},u1)));
    for(const status of ['pending','approved','cancelled','rejected']) await t.test(`${status} order does not qualify`,async()=>{await order(ids.user1!,status);await assert.rejects(()=>service.create(ids.book!,{rating:5},u1));});
    await order(ids.user1!,'completed',2);
    await t.test('completed purchaser can create with optional comment',async()=>{const review=await service.create(ids.book!,{rating:5},u1);assert.equal(review.rating,5);assert.equal(review.comment,null)});
    await t.test('quantity greater than one still permits only one review',async()=>assert.rejects(()=>service.create(ids.book!,{rating:4},u1)));
    await t.test('duplicate user and book is rejected',async()=>assert.rejects(()=>service.create(ids.book!,{rating:4},u1)));
    await order(ids.user1!,'completed');
    await t.test('multiple completed purchases still permit one review',async()=>assert.rejects(()=>service.create(ids.book!,{rating:4},u1)));
    await order(ids.user2!,'completed');
    await t.test('different users can review same book',async()=>{const review=await service.create(ids.book!,{rating:4,comment:' Hay '},u2);assert.equal(review.comment,'Hay')});
    await t.test('average and count after create',async()=>{const page=await service.listBook(ids.book!);assert.equal(page.count,2);assert.equal(page.average,4.5)});
    const own1=(await service.state(ids.book!,u1)).review!;
    await t.test('owner can update',async()=>{const review=await service.update(own1.id,{rating:3,comment:' Updated '},u1);assert.equal(review.rating,3);assert.equal(review.comment,'Updated')});
    await t.test('non-owner cannot update',async()=>assert.rejects(()=>service.update(own1.id,{rating:2},u2)));
    await t.test('average updates after edit',async()=>{const page=await service.listBook(ids.book!);assert.equal(page.average,3.5)});
    await t.test('non-owner cannot delete',async()=>assert.rejects(()=>service.remove(own1.id,u2)));
    await t.test('owner cannot delete',async()=>assert.rejects(()=>service.remove(own1.id,u1),(error:any)=>error.getResponse().code==='REVIEW_DELETE_NOT_ALLOWED'));
    await service.adminRemove(own1.id);
    await t.test('average and count update after delete',async()=>{const page=await service.listBook(ids.book!);assert.equal(page.count,1);assert.equal(page.average,4)});
    const own2=(await service.state(ids.book!,u2)).review!;
    await t.test('admin can delete',async()=>assert.deepEqual(await service.adminRemove(own2.id),{success:true}));
    await t.test('zero review state is sensible',async()=>{const page=await service.listBook(ids.book!);assert.equal(page.count,0);assert.equal(page.average,0)});
    await t.test('whitespace comment normalizes to null',async()=>{const review=await service.create(ids.book!,{rating:5,comment:'   '},u1);assert.equal(review.comment,null);await reset()});
    for(const rating of [0,6,4.5]) await t.test(`rating ${rating} rejected by DTO`,async()=>{const dto=Object.assign(new SaveReviewDto(),{rating});assert.ok((await validate(dto)).length>0)});
    await t.test('comment over 1000 characters rejected by DTO',async()=>{const dto=Object.assign(new SaveReviewDto(),{rating:5,comment:'x'.repeat(1001)});assert.ok((await validate(dto)).length>0)});
    await t.test('book does not exist',async()=>assert.rejects(()=>service.create(2147483647,{rating:5},u1)));
    await t.test('admin listing joins book and customer without N+1',async()=>{await service.create(ids.book!,{rating:5},u1);const page=await service.adminList();assert.ok(page.items.some(item=>item.bookId===ids.book&&item.userId===ids.user1))});
  } finally {
    await db.query('DELETE FROM reviews WHERE book_id=$1',[ids.book]).catch(()=>undefined);
    if(ids.orders.length) await db.query('DELETE FROM orders WHERE id=ANY($1::int[])',[ids.orders]).catch(()=>undefined);
    if(ids.user1&&ids.user2) await db.query('DELETE FROM users WHERE id=ANY($1::int[])',[[ids.user1,ids.user2]]).catch(()=>undefined);
    if(ids.book) await db.query('DELETE FROM books WHERE id=$1',[ids.book]).catch(()=>undefined);
    if(ids.category) await db.query('DELETE FROM categories WHERE id=$1',[ids.category]).catch(()=>undefined);
    await db.end();
  }
});
