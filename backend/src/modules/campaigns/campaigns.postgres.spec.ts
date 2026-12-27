import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { randomBytes, randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { migrations } from '../../database/migrations';
import { CampaignsService } from './campaigns.service';
import { AdminCampaignsController, AdminCampaignCreativesController, CampaignPlacementsController } from './campaigns.controller';
import { AuthGuard, AdminGuard } from '../auth/auth.guard';
import { AuthService } from '../auth/auth.service';
import { BooksService } from '../books/books.service';
import { RecommendationsService } from '../recommendations/recommendations.service';
import { OrdersService } from '../orders/orders.service';
import { InventoryService } from '../inventory/inventory.service';
import { VipService } from '../vip/vip.service';
import { PaymentsService } from '../payments/payments.service';
import { RefundsService } from '../refunds/refunds.service';
import { RewardsService } from '../rewards/rewards.service';
import { NotificationsService } from '../notifications/notifications.service';

@Module({}) class HttpTestModule {}

test('Phase 1 PostgreSQL: additive migration, availability, campaign lifecycle, concurrency and separation',async t=>{
  const connectionString=process.env.TEST_DATABASE_URL||process.env.DATABASE_URL;
  assert.ok(connectionString,'Set TEST_DATABASE_URL or a local DATABASE_URL');
  assert.ok(process.env.TEST_DATABASE_URL||['localhost','127.0.0.1','::1'].includes(new URL(connectionString!).hostname),
    'Refuse fixtures on non-local DATABASE_URL');
  const schema=`bb_campaign_qa_${randomBytes(8).toString('hex')}`;
  const owner=new Pool({connectionString,connectionTimeoutMillis:5000});
  const db=new Pool({connectionString,options:`-c search_path=${schema}`,max:12});
  let app:any;
  try {
    // All fixtures live in a newly-created isolated schema. Existing application data is never changed.
    await owner.query(`CREATE SCHEMA ${schema}`);
    for(const migration of migrations.slice(0,-1)) await db.query(migration.sql);
    const adminId=(await db.query(`INSERT INTO users(email,name,role) VALUES('admin@phase1.test','Admin','admin') RETURNING id`)).rows[0].id;
    const customerId=(await db.query(`INSERT INTO users(email,name,role) VALUES('customer@phase1.test','Customer','customer') RETURNING id`)).rows[0].id;
    const customer={id:customerId,email:'customer@phase1.test',name:'Customer',role:'customer' as const,status:'active' as const,avatarUrl:null};
    const rewards=new RewardsService(db,{now:()=>new Date('2026-10-11T03:00:00Z')});
    const legacyId=(await db.query('SELECT id FROM bluk_campaigns LIMIT 1')).rows[0].id;
    await rewards.openBox(customerId,legacyId,2);
    const legacyBefore=await rewards.overview(customerId);
    const ledgerBefore=(await db.query('SELECT * FROM bluk_ledger ORDER BY id')).rows;
    await db.query(migrations[migrations.length-1].sql);
    await t.test('additive migration preserves legacy campaign, claims, immutable ledger and reload',async()=>{
      assert.deepEqual((await db.query('SELECT * FROM bluk_ledger ORDER BY id')).rows,ledgerBefore);
      const after=await rewards.overview(customerId);
      assert.deepEqual(after.campaign,legacyBefore.campaign);
      assert.equal(after.balance,legacyBefore.balance);
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM campaigns')).rows[0].n,0);
    });
    const categoryId=(await db.query(`INSERT INTO categories(name,slug) VALUES('Phase1','phase1') RETURNING id`)).rows[0].id;
    const makeBook=async(name:string,scheduled=false)=>Number((await db.query(`INSERT INTO books(title,price,stock,category_id,release_status,release_at)
      VALUES($1,10000,10,$2,$3,CASE WHEN $4::boolean THEN NOW()+INTERVAL '10 days' ELSE NULL END) RETURNING id`,
      [name,categoryId,scheduled?'scheduled':'on_sale',scheduled])).rows[0].id);
    const saleId=await makeBook('A sale'),futureId=await makeBook('B future',true);
    const books=new BooksService(db,{} as any),recommendations=new RecommendationsService(db);
    const service=new CampaignsService(db);
    const notifications=new NotificationsService(db);
    const refunds=new RefundsService(db),inventory=new InventoryService(db),vip=new VipService(db);
    const payments=new PaymentsService(db,{get:()=>undefined} as any,{} as any,inventory,refunds);
    const orders=new OrdersService(db,{} as any,inventory,recommendations,vip,payments,refunds);
    let sequence=0;
    const hours=(n:number)=>new Date(Date.now()+n*3600000).toISOString();
    const input=(fields:any={})=>({code:`QA_${++sequence}`,name:'Launch',type:'PRODUCT_LAUNCH' as const,placement:'HOME_CINEMATIC' as const,
      startAt:hours(-1),endAt:hours(1),bookId:futureId,creativeKey:'ALICE_CINEMATIC',reminderEnabled:true,...fields});
    const create=(fields:any={})=>service.create(adminId,input(fields));

    await t.test('related/recommendations/catalog/detail share future release eligibility without changing ranking',async()=>{
      const related=(await books.related(saleId)).find(book=>book.id===futureId)!;
      const recommended=(await recommendations.forUser(customerId)).items.find(book=>book.id===futureId)!;
      const catalog=(await books.list({page:1,limit:24})).items.find(book=>book.id===futureId)!;
      const detail=await books.detail(futureId);
      for(const book of [related,recommended,catalog,detail]) {
        assert.equal(book.release_status,'scheduled');assert.ok(book.release_at);
        assert.equal(book.is_upcoming,true);assert.equal(book.is_purchasable,false);
      }
    });
    await t.test('quotes expose inactive-category/cancelled/stock availability for cart reconciliation',async()=>{
      await db.query('UPDATE categories SET is_active=FALSE WHERE id=$1',[categoryId]);
      let book=(await books.quotes([saleId])).items[0];
      assert.equal(book.category_is_active,false);assert.equal(book.is_purchasable,false);
      await db.query('UPDATE categories SET is_active=TRUE WHERE id=$1',[categoryId]);
      await db.query("UPDATE books SET release_status='cancelled' WHERE id=$1",[saleId]);
      assert.equal((await books.quotes([saleId])).items[0].is_purchasable,false);
      await db.query("UPDATE books SET release_status='on_sale',stock=0 WHERE id=$1",[saleId]);
      assert.equal((await books.quotes([saleId])).items[0].is_purchasable,false);
      await db.query('UPDATE books SET stock=10 WHERE id=$1',[saleId]);
    });
    await t.test('real checkout quote/create reject future Book; on_sale creates an order using DB price',async()=>{
      await assert.rejects(orders.quote(customer,{items:[{bookId:futureId,quantity:1}]}));
      const checkout={idempotencyKey:randomUUID(),paymentMethod:'cod' as const,recipientName:'Customer',phone:'0900000000',addressLine:'Phase1 test',items:[{bookId:futureId,quantity:1}]};
      await assert.rejects(orders.create(customer,checkout));
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM orders')).rows[0].n,0);
      const quote=await orders.quote(customer,{items:[{bookId:saleId,quantity:1}]});
      assert.equal(quote.finalTotal,10000);
      const order=await orders.create(customer,{...checkout,idempotencyKey:randomUUID(),items:[{bookId:saleId,quantity:1}]});
      assert.ok(order.id);assert.equal((await db.query('SELECT stock FROM books WHERE id=$1',[saleId])).rows[0].stock,9);
    });
    await t.test('create validates book, date range, placement, reminder schedule and code uniqueness atomically',async()=>{
      const draft=await create();assert.equal(draft.managementStatus,'DRAFT');assert.equal(draft.effectiveStatus,'DRAFT');
      for(const fields of [{bookId:2147483647},{endAt:hours(-2)},{placement:'REWARDS_MINIGAME'},
        {type:'MINIGAME'},{bookId:saleId,reminderEnabled:true},{startAt:'2026-10-11T00:00:00'}])
        await assert.rejects(create(fields));
      const count=(await db.query('SELECT COUNT(*)::int n FROM campaigns')).rows[0].n;
      assert.equal(count,1);
      await assert.rejects(create({code:draft.code.toLowerCase()}));
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM product_launch_campaigns')).rows[0].n,count);
      await service.transition(draft.id,'ARCHIVED');
    });
    await t.test('scheduled and active states/public payload are derived; active marketing never makes future Book purchasable',async()=>{
      const scheduled=await create({startAt:hours(4),endAt:hours(5)});
      assert.equal((await service.transition(scheduled.id,'PUBLISHED')).effectiveStatus,'SCHEDULED');
      assert.equal(await service.placement('HOME_CINEMATIC'),null);
      const active=await create();await service.transition(active.id,'PUBLISHED');
      const publicCampaign=(await service.placement('HOME_CINEMATIC'))!;
      assert.equal(publicCampaign.id,active.id);assert.equal(publicCampaign.book.id,futureId);
      assert.equal(publicCampaign.book.is_upcoming,true);assert.equal(publicCampaign.book.is_purchasable,false);
      assert.equal(publicCampaign.creativeKey,'ALICE_CINEMATIC');assert.equal(publicCampaign.reminderEnabled,true);
      assert.equal('createdBy' in publicCampaign,false);
      await assert.rejects(service.transition(active.id,'ARCHIVED'));
      await assert.rejects(service.update(active.id,{bookId:saleId}));
      await assert.rejects(service.update(active.id,{startAt:hours(-2)}));
      await service.update(active.id,{name:'Updated active',endAt:hours(2),displayConfig:{subtitle:'New'}});
      await assert.rejects(service.update(scheduled.id,{startAt:hours(1),endAt:hours(3)}));
      assert.equal((await service.detail(scheduled.id)).effectiveStatus,'SCHEDULED');
      await service.transition(active.id,'CANCELLED');await service.transition(scheduled.id,'ARCHIVED');
    });
    await t.test('public placement suppresses cancelled/inactive products and categories, but retains out-of-stock products',async()=>{
      const active=await create();await service.transition(active.id,'PUBLISHED');
      const before=(await db.query('SELECT * FROM books WHERE id=$1',[futureId])).rows[0];
      await db.query('UPDATE books SET stock=0 WHERE id=$1',[futureId]);
      const soldOut=(await service.placement('HOME_CINEMATIC'))!;
      assert.equal(soldOut.id,active.id);assert.equal(soldOut.book.is_purchasable,false);assert.equal(soldOut.book.stock,0);
      await db.query("UPDATE books SET release_status='cancelled' WHERE id=$1",[futureId]);
      assert.equal(await service.placement('HOME_CINEMATIC'),null);
      await db.query("UPDATE books SET release_status='scheduled',is_active=FALSE WHERE id=$1",[futureId]);
      assert.equal(await service.placement('HOME_CINEMATIC'),null);
      await db.query('UPDATE books SET is_active=TRUE WHERE id=$1',[futureId]);
      await db.query('UPDATE categories SET is_active=FALSE WHERE id=$1',[categoryId]);
      assert.equal(await service.placement('HOME_CINEMATIC'),null);
      await db.query('UPDATE categories SET is_active=TRUE WHERE id=$1',[categoryId]);
      await db.query('UPDATE books SET stock=$2 WHERE id=$1',[futureId,before.stock]);
      assert.equal((await service.placement('HOME_CINEMATIC'))!.id,active.id);
      await notifications.reminder(customerId,futureId,true);
      await db.query("UPDATE books SET release_at=NOW()-INTERVAL '1 second' WHERE id=$1",[futureId]);
      await notifications.releaseDue();
      const released=(await service.placement('HOME_CINEMATIC'))!;
      assert.equal(released.id,active.id);assert.equal(released.book.release_status,'on_sale');
      assert.equal(released.book.is_upcoming,false);assert.equal(released.book.is_purchasable,true);
      assert.equal((await db.query("SELECT COUNT(*)::int n FROM notifications WHERE user_id=$1 AND type='PRODUCT_RELEASED'",[customerId])).rows[0].n,1);
      await db.query('DELETE FROM product_release_reminders WHERE user_id=$1 AND book_id=$2',[customerId,futureId]);
      await db.query('UPDATE books SET release_status=$2,release_at=$3 WHERE id=$1',[futureId,before.release_status,before.release_at]);
      await service.transition(active.id,'CANCELLED');
    });
    await t.test('simultaneous publishers across separate service instances cannot create overlapping published windows',async()=>{
      const a=await create(),b=await create();
      const outcomes=await Promise.allSettled([service.transition(a.id,'PUBLISHED'),new CampaignsService(db).transition(b.id,'PUBLISHED')]);
      assert.equal(outcomes.filter(result=>result.status==='fulfilled').length,1);
      assert.equal(outcomes.filter(result=>result.status==='rejected').length,1);
      for(const item of [a,b]) await service.transition(item.id,'CANCELLED');
    });
    await t.test('concurrent scheduled edit and publish serialize the shared overlap check',async()=>{
      const a=await create({startAt:hours(4),endAt:hours(5)}),b=await create({startAt:hours(6),endAt:hours(7)});
      await service.transition(a.id,'PUBLISHED');
      const outcomes=await Promise.allSettled([
        service.update(a.id,{endAt:hours(8)}),new CampaignsService(db).transition(b.id,'PUBLISHED'),
      ]);
      assert.equal(outcomes.filter(result=>result.status==='fulfilled').length,1);
      assert.equal(outcomes.filter(result=>result.status==='rejected').length,1);
      for(const item of [a,b]) await service.transition(item.id,'ARCHIVED');
    });
    await t.test('touching time windows are allowed; scheduled edits revalidate overlap',async()=>{
      const boundary=hours(6),a=await create({startAt:hours(4),endAt:boundary}),b=await create({startAt:boundary,endAt:hours(8)});
      await service.transition(a.id,'PUBLISHED');await service.transition(b.id,'PUBLISHED');
      await assert.rejects(service.update(a.id,{endAt:hours(7)}));
      for(const item of [a,b]) await service.transition(item.id,'ARCHIVED');
    });
    await t.test('ended/cancelled marketing preserves Book lifecycle and existing reminder; archive is read-only',async()=>{
      await notifications.reminder(customerId,futureId,true);
      const active=await create();await service.transition(active.id,'PUBLISHED');await service.transition(active.id,'CANCELLED');
      assert.equal((await books.detail(futureId)).release_status,'scheduled');
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM product_release_reminders')).rows[0].n,1);
      assert.equal(await service.placement('HOME_CINEMATIC'),null);
      await assert.rejects(service.transition(active.id,'PUBLISHED'));
      await service.transition(active.id,'ARCHIVED');await assert.rejects(service.update(active.id,{name:'No'}));
      const ended=await create({bookId:saleId,reminderEnabled:false});await service.transition(ended.id,'PUBLISHED');
      await db.query(`UPDATE campaigns SET start_at=NOW()-INTERVAL '2 days',end_at=NOW()-INTERVAL '1 day' WHERE id=$1`,[ended.id]);
      assert.equal((await service.detail(ended.id)).effectiveStatus,'ENDED');
      assert.equal(await service.placement('HOME_CINEMATIC'),null);
      assert.equal((await books.detail(saleId)).release_status,'on_sale');
      assert.equal((await books.detail(saleId)).is_purchasable,true);
      await assert.rejects(service.update(ended.id,{bookId:futureId}));
      await service.transition(ended.id,'ARCHIVED');
    });
    await t.test('end early derives ENDED, removes placement and preserves Book/reminders/notifications',async()=>{
      const active=await create();await service.transition(active.id,'PUBLISHED');
      assert.equal((await service.placement('HOME_CINEMATIC'))!.id,active.id);
      const snapshot=async()=>({books:(await db.query('SELECT * FROM books ORDER BY id')).rows,
        reminders:(await db.query('SELECT * FROM product_release_reminders ORDER BY user_id,book_id')).rows,
        notifications:(await db.query('SELECT * FROM notifications ORDER BY id')).rows});
      const before=await snapshot();assert.ok(before.reminders.length);
      await assert.rejects(service.update(active.id,{endAt:hours(-0.01)}));
      const results=await Promise.allSettled([service.endEarly(active.id),new CampaignsService(db).endEarly(active.id)]);
      assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
      assert.equal(results.filter(r=>r.status==='rejected').length,1);
      const ended=await service.detail(active.id);
      assert.equal(ended.effectiveStatus,'ENDED');assert.equal(ended.managementStatus,'PUBLISHED');
      assert.equal(await service.placement('HOME_CINEMATIC'),null);
      assert.deepEqual(await snapshot(),before);
      assert.equal((await db.query('SELECT end_at>start_at AND end_at<=clock_timestamp() AS valid FROM campaigns WHERE id=$1',[active.id])).rows[0].valid,true);
      await assert.rejects(service.endEarly(active.id),{status:409});
      await service.transition(active.id,'ARCHIVED');
    });
    await t.test('end early rejects draft, scheduled, cancelled and archived without mutation',async()=>{
      for(const state of ['DRAFT','SCHEDULED','CANCELLED','ARCHIVED']) {
        const record=await create({startAt:hours(4),endAt:hours(5)});
        if(state!=='DRAFT')await service.transition(record.id,state==='SCHEDULED'?'PUBLISHED':state as 'CANCELLED'|'ARCHIVED');
        const before=await service.detail(record.id);
        await assert.rejects(service.endEarly(record.id),{status:409});
        assert.deepEqual(await service.detail(record.id),before);
        if(state==='SCHEDULED')await service.transition(record.id,'ARCHIVED');
      }
    });
    await t.test('draft allows full configuration edits; publish revalidates changed Book schedule',async()=>{
      const draft=await create();
      await assert.rejects(service.update(draft.id,{creativeKey:'OTHER'}),{status:400});
      assert.equal((await service.detail(draft.id)).creativeKey,'ALICE_CINEMATIC');
      const updated=await service.update(draft.id,{code:'EDITED_DRAFT',bookId:saleId,reminderEnabled:false,creativeKey:'ALICE_CINEMATIC',startAt:hours(10),endAt:hours(11)});
      assert.equal(updated.bookId,saleId);assert.equal(updated.creativeKey,'ALICE_CINEMATIC');
      const pending=await create();
      await db.query("UPDATE books SET release_status='cancelled',release_at=NULL WHERE id=$1",[futureId]);
      await assert.rejects(service.transition(pending.id,'PUBLISHED'));
      await db.query("UPDATE books SET release_status='scheduled',release_at=NOW()+INTERVAL '10 days' WHERE id=$1",[futureId]);
    });
    await t.test('HTTP routes enforce authentication/admin, DTO offset validation and session-created audit identity',async()=>{
      app=await NestFactory.create({
        module:HttpTestModule,controllers:[AdminCampaignsController,AdminCampaignCreativesController,CampaignPlacementsController],providers:[
          {provide:CampaignsService,useValue:service},AuthGuard,AdminGuard,
          {provide:AuthService,useValue:{userFromToken:async(token:string)=>token==='admin'?{...customer,id:adminId,role:'admin'}:customer}},
        ],
      } as any,{logger:false});
      app.use(cookieParser());app.setGlobalPrefix('api');app.useGlobalPipes(new ValidationPipe({whitelist:true,transform:true}));
      await app.listen(0,'127.0.0.1');const base=await app.getUrl();
      const emptyPlacement=await fetch(`${base}/api/campaigns/placements/HOME_CINEMATIC`);
      assert.equal(emptyPlacement.status,200);assert.equal(await emptyPlacement.text(),'null');
      assert.equal((await fetch(`${base}/api/admin/campaigns`)).status,401);
      assert.equal((await fetch(`${base}/api/admin/campaigns`,{headers:{cookie:'bluebook_session=customer'}})).status,403);
      const post=async(body:any)=>fetch(`${base}/api/admin/campaigns`,{method:'POST',headers:{cookie:'bluebook_session=admin','content-type':'application/json'},body:JSON.stringify(body)});
      const headers={cookie:'bluebook_session=admin','content-type':'application/json'};
      const catalogUrl=`${base}/api/admin/campaign-creatives`;
      assert.equal((await fetch(catalogUrl)).status,401);
      assert.equal((await fetch(catalogUrl,{headers:{cookie:'bluebook_session=customer'}})).status,403);
      const catalog=await (await fetch(`${catalogUrl}?type=PRODUCT_LAUNCH&placement=HOME_CINEMATIC&bookId=${futureId}`,{headers})).json() as any[];
      assert.equal(catalog.length,1);
      assert.equal(catalog[0].key,'ALICE_CINEMATIC');assert.equal(catalog[0].label,'Alice Cinematic');
      assert.equal(catalog[0].campaignType,'PRODUCT_LAUNCH');assert.equal(catalog[0].placement,'HOME_CINEMATIC');
      assert.equal(catalog[0].enabled,true);assert.equal(catalog[0].compatibilityMode,'BOOK_SPECIFIC');
      assert.equal(catalog[0].compatible,null);assert.equal(catalog[0].compatibilityStatus,'NOT_IMPLEMENTED');
      assert.deepEqual(await (await fetch(`${catalogUrl}?type=MINIGAME`,{headers})).json(),[]);
      assert.deepEqual(await (await fetch(`${catalogUrl}?placement=REWARDS_MINIGAME`,{headers})).json(),[]);
      assert.equal((await fetch(`${catalogUrl}?bookId=2147483647`,{headers})).status,400);
      assert.equal((await fetch(`${catalogUrl}?bookId=invalid`,{headers})).status,400);
      for(const fields of [{creativeKey:'UNKNOWN_CREATIVE'},{creativeKey:'SOME_RANDOM_KEY'},
        {placement:'REWARDS_MINIGAME'},{type:'MINIGAME'}]) assert.equal((await post(input(fields))).status,400);
      const guardedDraft=await (await post(input({startAt:hours(25),endAt:hours(26)}))).json() as any;
      for(const fields of [{creativeKey:'UNKNOWN_CREATIVE'},{placement:'REWARDS_MINIGAME'},{type:'MINIGAME'}]) {
        const rejected=await fetch(`${base}/api/admin/campaigns/${guardedDraft.id}`,{method:'PATCH',headers,body:JSON.stringify(fields)});
        assert.equal(rejected.status,400);
        assert.equal((await service.detail(guardedDraft.id)).creativeKey,'ALICE_CINEMATIC');
      }
      // Legacy unknown key is retained and readable; publish revalidates without rewriting history.
      await db.query("UPDATE product_launch_campaigns SET creative_key='LEGACY_UNKNOWN' WHERE campaign_id=$1",[guardedDraft.id]);
      const legacy=await service.detail(guardedDraft.id);assert.equal(legacy.creativeLabel,null);
      assert.equal((await fetch(`${base}/api/admin/campaigns/${guardedDraft.id}/publish`,{method:'POST',headers})).status,400);
      assert.deepEqual(await service.detail(guardedDraft.id),legacy);
      assert.equal((await post(input({startAt:'2026-10-11T00:00:00'}))).status,400);
      const result=await post({...input(),createdBy:customerId});assert.equal(result.status,201);
      const created=await result.json() as any;assert.equal(created.createdBy,adminId);
      const published=await fetch(`${base}/api/admin/campaigns/${created.id}/publish`,{method:'POST',headers:{cookie:'bluebook_session=admin'}});
      assert.equal(published.status,201);
      const editActive=await fetch(`${base}/api/admin/campaigns/${created.id}`,{method:'PATCH',
        headers:{cookie:'bluebook_session=admin','content-type':'application/json'},body:JSON.stringify({name:'HTTP partial edit'})});
      assert.equal(editActive.status,200);
      const edited=await editActive.json() as any;
      assert.equal(edited.name,'HTTP partial edit');assert.equal(edited.bookId,created.bookId);
      assert.equal(edited.creativeKey,created.creativeKey);assert.equal(edited.reminderEnabled,created.reminderEnabled);
      const illegalEdit=await fetch(`${base}/api/admin/campaigns/${created.id}`,{method:'PATCH',
        headers:{cookie:'bluebook_session=admin','content-type':'application/json'},body:JSON.stringify({bookId:saleId})});
      assert.equal(illegalEdit.status,409);
      const publicResult=await fetch(`${base}/api/campaigns/placements/HOME_CINEMATIC`);
      assert.equal(publicResult.status,200);const publicBody=await publicResult.json() as any;
      assert.equal(publicBody.id,created.id);assert.equal('creativeLabel' in publicBody,false);
      const endUrl=`${base}/api/admin/campaigns/${created.id}/end`;
      assert.equal((await fetch(endUrl,{method:'POST'})).status,401);
      assert.equal((await fetch(endUrl,{method:'POST',headers:{cookie:'bluebook_session=customer'}})).status,403);
      const ended=await fetch(endUrl,{method:'POST',headers:{cookie:'bluebook_session=admin'}});
      assert.equal(ended.status,201);assert.equal((await ended.json() as any).effectiveStatus,'ENDED');
      assert.equal(await (await fetch(`${base}/api/campaigns/placements/HOME_CINEMATIC`)).text(),'null');
      assert.equal((await fetch(endUrl,{method:'POST',headers:{cookie:'bluebook_session=admin'}})).status,409);
      assert.equal((await fetch(`${base}/api/campaigns/placements/UNKNOWN`)).status,400);
      assert.equal(await service.placement('REWARDS_MINIGAME'),null);
      const page=await fetch(`${base}/api/admin/campaigns?page=1&limit=2`,{headers:{cookie:'bluebook_session=admin'}});
      assert.equal((await page.json() as any).items.length,2);
    });
    await t.test('campaign work never alters minigame claim/reload or immutable ledger',async()=>{
      const after=await rewards.overview(customerId);assert.deepEqual(after.campaign,legacyBefore.campaign);
      assert.deepEqual((await db.query('SELECT * FROM bluk_ledger ORDER BY id')).rows,ledgerBefore);
    });
    await t.test('admin book projection and effective-status filters work before pagination for all six states',async()=>{
      for(const state of ['DRAFT','SCHEDULED','ACTIVE','ENDED','CANCELLED','ARCHIVED']) {
        const record=await create({name:`Coverage-${state}`});
        const status=['SCHEDULED','ACTIVE','ENDED'].includes(state)?'PUBLISHED':state;
        const start=state==='SCHEDULED'?hours(20):hours(-2);
        const end=state==='ENDED'?hours(-1):hours(21);
        await db.query('UPDATE campaigns SET status=$2,start_at=$3,end_at=$4 WHERE id=$1',[record.id,status,start,end]);
        const detail=await service.detail(record.id);
        assert.equal(detail.book.id,futureId);assert.equal(detail.book.title,'B future');
        assert.equal(detail.book.release_status,'scheduled');assert.equal(detail.book.is_purchasable,false);
        const page=await service.list({q:'Coverage-',effectiveStatus:state,page:1,limit:1});
        assert.equal(page.total,1);assert.equal(page.items.length,1);
        assert.equal(page.items[0].effectiveStatus,state);assert.equal(page.items[0].book.title,'B future');
        assert.equal((await service.list({q:'Coverage-',effectiveStatus:state,page:2,limit:1})).items.length,0);
      }
      assert.equal((await service.list({q:'Coverage-',type:'MINIGAME',page:1,limit:20})).total,0);
      const response=await fetch(`${await app.getUrl()}/api/admin/campaigns?effectiveStatus=UNKNOWN`,{headers:{cookie:'bluebook_session=admin'}});
      assert.equal(response.status,400);
    });
  } finally {
    if(app) await app.close();
    await db.end();
    // Only remove the disposable schema this test created; never drop/rollback application tables.
    await owner.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await owner.end();
  }
});
