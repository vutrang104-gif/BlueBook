import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { validate } from 'class-validator';
import { Pool } from 'pg';
import { ReportingService } from './reporting.service';
import { InventoryService } from '../inventory/inventory.service';
import { InventoryQueryDto } from '../inventory/dto/inventory.dto';

const connectionString=process.env.TEST_DATABASE_URL||process.env.DATABASE_URL;
const local=connectionString&&['localhost','127.0.0.1','::1'].includes(new URL(connectionString).hostname);
test('operational inventory filter accepts attention and rejects unsupported stock values',async()=>{
  assert.equal((await validate(Object.assign(new InventoryQueryDto(),{stock:'attention'}))).length,0);
  assert.ok((await validate(Object.assign(new InventoryQueryDto(),{stock:'unknown'}))).length>0);
});
test('dashboard queue counts and inventory attention match persisted data in an isolated schema',{skip:!connectionString||(!process.env.TEST_DATABASE_URL&&!local)},async t=>{
  const admin=new Pool({connectionString,connectionTimeoutMillis:3000});
  try{await admin.query('SELECT 1')}catch{await admin.end();t.skip('Local PostgreSQL unavailable');return}
  const schema=`bb_operational_qa_${Date.now()}_${Math.floor(Math.random()*100000)}`;
  assert.match(schema,/^bb_operational_qa_[0-9]+_[0-9]+$/);
  const db=new Pool({connectionString,options:`-c search_path=${schema}`,max:4});
  try{
    await admin.query(`CREATE SCHEMA ${schema}`);
    await db.query(`CREATE TABLE users(id INTEGER,role TEXT);
      CREATE TABLE categories(id INTEGER,name TEXT,slug TEXT);
      CREATE TABLE books(id INTEGER,title TEXT,author TEXT,stock INTEGER,low_stock_threshold INTEGER,is_active BOOLEAN,category_id INTEGER);
      CREATE TABLE authors(id INTEGER,name TEXT);
      CREATE TABLE book_authors(book_id INTEGER,author_id INTEGER);
      CREATE TABLE orders(id INTEGER,customer_name TEXT,total NUMERIC,status TEXT,created_at TIMESTAMPTZ DEFAULT NOW(),updated_at TIMESTAMPTZ DEFAULT NOW());
      CREATE TABLE order_status_history(id INTEGER,order_id INTEGER,to_status TEXT,created_at TIMESTAMPTZ DEFAULT NOW());
      CREATE TABLE order_items(order_id INTEGER,book_id INTEGER,title TEXT,quantity INTEGER,net_line_total NUMERIC);
      CREATE TABLE withdrawal_requests(id INTEGER,status TEXT);
      INSERT INTO users VALUES(1,'customer'),(2,'customer'),(3,'admin');
      INSERT INTO categories VALUES(1,'QA','qa');
      INSERT INTO books VALUES(7,'Out','QA',0,5,TRUE,1),(8,'Low','QA',2,5,TRUE,1),(9,'Stocked','QA',10,5,TRUE,1),(10,'Above own threshold','QA',4,3,TRUE,1),(11,'Inactive out','QA',0,5,FALSE,1);
      INSERT INTO orders(id,customer_name,total,status) VALUES(1,'QA',100,'pending'),(2,'QA',200,'approved'),(3,'QA',300,'completed'),(4,'QA',400,'cancelled');
      INSERT INTO order_status_history(id,order_id,to_status) VALUES(1,3,'completed');
      INSERT INTO order_items VALUES(3,9,'Stocked',1,300);
      INSERT INTO withdrawal_requests VALUES(1,'pending'),(2,'completed'),(3,'rejected'),(4,'pending');`);
    const dashboard=await new ReportingService(db).dashboard(7);
    assert.equal(dashboard.customers,2);assert.equal(dashboard.pending_orders,1);assert.equal(dashboard.approved_orders,1);assert.equal(dashboard.low_stock_books,2);assert.equal(dashboard.pending_withdrawals,2);assert.equal(dashboard.realized_revenue,300);assert.equal(dashboard.approved_value,200);
    const inventory=new InventoryService(db),attention=await inventory.list({stock:'attention'});
    assert.equal(attention.total,dashboard.low_stock_books);assert.deepEqual(attention.items.map(row=>row.id),[7,8]);
    const paged=await inventory.list({stock:'attention',limit:1,page:2});assert.equal(paged.total,2);assert.deepEqual(paged.items.map(row=>row.id),[8]);
    assert.deepEqual((await inventory.list({stock:'out'})).items.map(row=>row.id),[7,11]);
    assert.deepEqual((await inventory.list({stock:'low'})).items.map(row=>row.id),[8]);
    assert.equal((await inventory.list({stock:'attention',q:'Stocked'})).total,0);
    await db.query("UPDATE withdrawal_requests SET status='completed' WHERE status='pending';UPDATE orders SET status='approved' WHERE status='pending';UPDATE books SET stock=20 WHERE is_active");
    const resolved=await new ReportingService(db).dashboard(30);assert.equal(resolved.pending_orders,0);assert.equal(resolved.low_stock_books,0);assert.equal(resolved.pending_withdrawals,0);
  }finally{await db.end();await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);await admin.end()}
});
