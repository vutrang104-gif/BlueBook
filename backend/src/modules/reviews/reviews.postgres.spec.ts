import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Pool } from 'pg';
import { migrations } from '../../database/migrations';
import { ReviewsService } from './reviews.service';
import { AccountService } from '../account/account.service';
import { BooksService } from '../books/books.service';

const connectionString=process.env.TEST_DATABASE_URL||process.env.DATABASE_URL;
const local=connectionString&&['localhost','127.0.0.1','::1'].includes(new URL(connectionString).hostname);
test('PostgreSQL migration and concurrent one-edit invariant in an isolated test schema',{skip:!connectionString||(!process.env.TEST_DATABASE_URL&&!local)},async t=>{
 const admin=new Pool({connectionString,connectionTimeoutMillis:3000});
 try{await admin.query('SELECT 1')}catch(error){await admin.end();t.skip('Local PostgreSQL unavailable; service tests still run');return}
 const schema=`bb_review_qa_${Date.now()}_${Math.floor(Math.random()*100000)}`;
 assert.match(schema,/^bb_review_qa_[0-9]+_[0-9]+$/);
 const db=new Pool({connectionString,options:`-c search_path=${schema}`,max:4});
 try{
  await admin.query(`CREATE SCHEMA ${schema}`);
  await db.query(`CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT,email TEXT,avatar_url TEXT);
   CREATE TABLE books(id INTEGER PRIMARY KEY,title TEXT);
   CREATE TABLE orders(id INTEGER PRIMARY KEY,user_id INTEGER,status TEXT);
   CREATE TABLE order_items(order_id INTEGER,book_id INTEGER);
   CREATE TABLE reviews(id BIGSERIAL PRIMARY KEY,user_id INTEGER REFERENCES users(id),book_id INTEGER REFERENCES books(id),rating INTEGER,comment TEXT,created_at TIMESTAMPTZ DEFAULT NOW(),updated_at TIMESTAMPTZ DEFAULT NOW(),UNIQUE(user_id,book_id));
   INSERT INTO users VALUES(1,'QA','qa@test.local',NULL),(2,'Minh','minh@test.local',NULL);
   INSERT INTO books VALUES(1,'BlueBook'),(2,'Other book');
   INSERT INTO orders VALUES(1,1,'completed');INSERT INTO order_items VALUES(1,1);
   INSERT INTO reviews(user_id,book_id,rating)VALUES(1,1,5)`);
  await db.query(migrations.find(m=>m.id==='013_review_one_edit')!.sql);
  await db.query(migrations.find(m=>m.id==='014_review_visibility')!.sql);
  const existing=(await db.query('SELECT edit_count,edited_at FROM reviews')).rows[0];assert.equal(existing.edit_count,0);assert.equal(existing.edited_at,null);
  await assert.rejects(db.query('UPDATE reviews SET edit_count=2'),(error:any)=>error.code==='23514');
  const service=new ReviewsService(db),user:any={id:1,role:'customer'};
  const results=await Promise.allSettled([service.update(1,{rating:4},user),service.update(1,{rating:3},user)]);
  assert.equal(results.filter(result=>result.status==='fulfilled').length,1);
  const failed=results.find(result=>result.status==='rejected') as PromiseRejectedResult;assert.equal(failed.reason.getResponse().code,'REVIEW_EDIT_LIMIT_REACHED');
  assert.equal((await db.query('SELECT edit_count FROM reviews')).rows[0].edit_count,1);
  await db.query(`INSERT INTO reviews(user_id,book_id,rating,comment) VALUES(2,1,5,'Excellent'),(2,2,2,'Other comment')`);
  const editedRating=(await db.query('SELECT rating FROM reviews WHERE id=1')).rows[0].rating;
  await t.test('existing visible reviews appear and contribute to public average/count',async()=>{
    const page=await service.listBook(1);assert.equal(page.count,2);assert.equal(page.items.length,2);assert.equal(page.average,(editedRating+5)/2);
    assert.equal(page.items.find(item=>Number(item.id)===1).isHidden,false);
  });
  await t.test('admin hide preserves persisted identity, one-edit state, ownership and uniqueness',async()=>{
    const result=await service.adminSetVisibility(1,true);assert.equal(result.isHidden,true);assert.equal(result.editCount,1);
    const row=(await db.query('SELECT * FROM reviews WHERE id=1')).rows[0];assert.equal(row.user_id,1);assert.equal(row.edit_count,1);
    const state=await service.state(1,user);assert.equal(state.review.isHidden,true);assert.equal(state.review.canEdit,false);
    await assert.rejects(service.create(1,{rating:5},user),(error:any)=>error.getResponse().code==='REVIEW_ALREADY_EXISTS');
    await assert.rejects(service.update(1,{rating:5},user),(error:any)=>error.getResponse().code==='REVIEW_EDIT_LIMIT_REACHED');
  });
  await t.test('hidden review disappears from public list and public aggregates',async()=>{
    const page=await service.listBook(1);assert.equal(page.count,1);assert.equal(page.average,5);assert.deepEqual(page.items.map(item=>Number(item.id)),[2]);
  });
  await t.test('admin product, star, visibility, text search and combined filters run before pagination',async()=>{
    assert.equal((await service.adminList(1,20,{bookId:1})).total,2);
    assert.deepEqual((await service.adminList(1,20,{rating:5})).items.map(item=>Number(item.id)),[2]);
    assert.deepEqual((await service.adminList(1,20,{visibility:'hidden'})).items.map(item=>Number(item.id)),[1]);
    assert.equal((await service.adminList(1,20,{visibility:'visible'})).total,2);
    for(const [q,total] of [['Minh',2],['minh@test.local',2],['Excellent',1],['Other book',1]] as const)assert.equal((await service.adminList(1,20,{q})).total,total);
    const filtered=await service.adminList(1,20,{bookId:1,rating:5,visibility:'visible',q:'Excellent'});assert.equal(filtered.total,1);assert.equal(Number(filtered.items[0].id),2);
    const first=await service.adminList(1,1),second=await service.adminList(2,1);assert.equal(first.total,3);assert.equal(first.items.length,1);assert.equal(second.page,2);assert.equal(second.limit,1);assert.notEqual(first.items[0].id,second.items[0].id);
    const impossible=await service.adminList(1,20,{bookId:2,visibility:'hidden'});assert.equal(impossible.total,0);assert.deepEqual(impossible.items,[]);
    const malicious=await service.adminList(1,20,{q:"' OR TRUE --"});assert.equal(malicious.total,0);
  });
  await t.test('admin restore returns review to public averages without resetting edit count',async()=>{
    const result=await service.adminSetVisibility(1,false);assert.equal(result.editCount,1);assert.equal(result.isHidden,false);
    const page=await service.listBook(1);assert.equal(page.count,2);assert.equal(page.average,(editedRating+5)/2);assert.equal(page.items.length,2);
    await assert.rejects(service.adminSetVisibility(999,true),(error:any)=>error.getStatus()===404);
  });
  await t.test('related product rating/count also exclude hidden reviews',async()=>{
    await db.query(`CREATE TABLE categories(id INTEGER,name TEXT,slug TEXT,is_active BOOLEAN);
      CREATE TABLE authors(id INTEGER,name TEXT,slug TEXT,avatar_url TEXT,is_active BOOLEAN);
      CREATE TABLE book_authors(book_id INTEGER,author_id INTEGER);
      CREATE TABLE book_images(id INTEGER,book_id INTEGER,url TEXT,sort_order INTEGER);
      ALTER TABLE books ADD COLUMN category_id INTEGER DEFAULT 1,ADD COLUMN author TEXT,ADD COLUMN description TEXT,ADD COLUMN price NUMERIC DEFAULT 10000,ADD COLUMN stock INTEGER DEFAULT 5,ADD COLUMN low_stock_threshold INTEGER DEFAULT 1,ADD COLUMN image_url TEXT,ADD COLUMN is_active BOOLEAN DEFAULT TRUE,ADD COLUMN created_at TIMESTAMPTZ DEFAULT NOW();
      ALTER TABLE books ADD COLUMN release_status TEXT DEFAULT 'on_sale',ADD COLUMN release_at TIMESTAMPTZ;
      ALTER TABLE order_items ADD COLUMN quantity INTEGER DEFAULT 1;
      INSERT INTO categories VALUES(1,'QA category','qa',TRUE);`);
    const books=new BooksService(db,null as any);
    let related=await books.related(1);assert.equal(related[0].average_rating,2);assert.equal(related[0].review_count,1);
    await service.adminSetVisibility(3,true);related=await books.related(1);assert.equal(related[0].average_rating,0);assert.equal(related[0].review_count,0);
    await service.adminSetVisibility(3,false);related=await books.related(1);assert.equal(related[0].average_rating,2);assert.equal(related[0].review_count,1);
  });
  await t.test('wallet allowance uses persisted usage including cancelled orders and preserves null limits',async()=>{
    await db.query(`CREATE TABLE promotions(id INTEGER PRIMARY KEY,code TEXT,name TEXT,description TEXT,discount_type TEXT,discount_value NUMERIC,maximum_discount NUMERIC,minimum_order_amount NUMERIC,scope TEXT,start_at TIMESTAMPTZ,end_at TIMESTAMPTZ,is_active BOOLEAN,usage_limit_total INTEGER,usage_limit_per_user INTEGER);
      CREATE TABLE user_vouchers(user_id INTEGER,promotion_id INTEGER,saved_at TIMESTAMPTZ DEFAULT NOW());
      CREATE TABLE promotion_usages(user_id INTEGER,promotion_id INTEGER,order_id INTEGER);
      INSERT INTO promotions VALUES(1,'QA','QA','','fixed',10000,NULL,0,'order',NOW()-INTERVAL '1 day',NOW()+INTERVAL '1 day',TRUE,3,2),
        (2,'UNLIMITED','Unlimited','','fixed',10000,NULL,0,'order',NOW()-INTERVAL '1 day',NOW()+INTERVAL '1 day',TRUE,NULL,NULL);
      INSERT INTO user_vouchers VALUES(1,1,NOW()),(1,2,NOW());`);
    const account=new AccountService(db,null as any,null as any);
    const wallet=async()=>{const rows=await account.savedVouchers(1);return rows.find(row=>row.id===1)};
    let row=await wallet();assert.equal(row.perUserLimit,2);assert.equal(row.usedByUser,0);assert.equal(row.remainingByUser,2);assert.equal(row.status,'active');
    await db.query(`INSERT INTO promotion_usages VALUES(1,1,1);UPDATE orders SET status='cancelled' WHERE id=1`);
    row=await wallet();assert.equal(row.usedByUser,1);assert.equal(row.remainingByUser,1);assert.equal(row.status,'active');
    await db.query('INSERT INTO promotion_usages VALUES(1,1,2)');
    row=await wallet();assert.equal(row.usedByUser,2);assert.equal(row.remainingByUser,0);assert.equal(row.status,'user_exhausted');
    await db.query('INSERT INTO promotion_usages VALUES(2,1,3),(1,2,4),(1,2,5)');
    assert.equal((await wallet()).status,'exhausted');
    const unlimited=(await account.savedVouchers(1)).find(row=>row.id===2);assert.equal(unlimited.perUserLimit,null);assert.equal(unlimited.remainingByUser,null);assert.equal(unlimited.usedByUser,2);
  });
 }finally{await db.end();await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);await admin.end()}
});
