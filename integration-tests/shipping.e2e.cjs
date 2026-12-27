// Test driver only. Neither production service imports this fixture/provisioning code.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const path = require('node:path');
const { randomBytes, randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const { createServer } = require('node:net');
const root = path.resolve(__dirname, '..');
const rb = require('node:module').createRequire(path.join(root, 'backend/package.json'));
rb('dotenv').config({ path: path.join(root, 'backend/.env'), quiet: true });
const { Pool } = rb('pg'), { sign } = rb('jsonwebtoken');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const freePort = () => new Promise((resolve,reject) => {
  const server=createServer();server.once('error',reject);server.listen(0,'127.0.0.1',()=>{const port=server.address().port;server.close(()=>resolve(port));});
});
function child(file, cwd, env) {
  const process = spawn(global.process.execPath, [file], { cwd, env, stdio:['ignore','pipe','pipe'], windowsHide:true });
  // Drain logs without recording credential-bearing errors/payloads in artifacts.
  process.stdout.on('data',()=>{});process.stderr.on('data',()=>{});
  process.on('error',()=>{});
  return process;
}
async function stop(process) {
  if (!process || process.exitCode !== null || process.signalCode) return;
  await new Promise(resolve=>{process.once('exit',resolve);process.kill('SIGTERM');});
}
async function ready(base, process, route) {
  // Cold startup on local Windows/Docker can exceed 15 seconds.
  for(let i=0;i<600;i++) {
    if(process.exitCode!==null || process.signalCode)throw new Error('Integration child exited before readiness');
    try { if((await fetch(base+route,{signal:AbortSignal.timeout(500)})).ok)return; }catch{}
    await delay(100);
  }
  throw new Error('Integration child readiness timed out');
}

test('separate BlueBook and mock-carrier processes: real HTTP shipping contract and durable callbacks', {timeout:120000}, async t => {
  const connectionString = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  assert.ok(connectionString,'Set local TEST_DATABASE_URL or backend DATABASE_URL');
  assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(connectionString).hostname),'E2E only runs on local PostgreSQL');
  const suffix=randomBytes(7).toString('hex'), bbSchema=`bb_shipping_e2e_${suffix}`, mockSchema=`mc_shipping_e2e_${suffix}`, mockRole=`mc_shipping_role_${suffix}`;
  const admin=new Pool({connectionString,connectionTimeoutMillis:5000});
  const db=new Pool({connectionString,options:`-c search_path=${bbSchema}`,max:4});
  const apiKey=randomBytes(24).toString('hex'), webhookSecret=randomBytes(24).toString('hex'), sessionSecret=randomBytes(32).toString('hex'), rolePassword=randomBytes(24).toString('hex');
  let backendProcess, carrierProcess, roleCreated=false;
  try {
    await admin.query(`CREATE SCHEMA ${bbSchema}`);
    // A test-only login can own its schema but has no access to BlueBook schema.
    await admin.query(`CREATE ROLE ${mockRole} LOGIN PASSWORD '${rolePassword}'`);roleCreated=true;
    await admin.query(`CREATE SCHEMA ${mockSchema} AUTHORIZATION ${mockRole}`);
    const bbUrl=new URL(connectionString);bbUrl.searchParams.set('options',`-c search_path=${bbSchema}`);
    const mockUrl=new URL(connectionString);mockUrl.username=mockRole;mockUrl.password=rolePassword;mockUrl.searchParams.delete('options');
    let bbPort=await freePort(), mockPort=await freePort();while(mockPort===bbPort)mockPort=await freePort();
    const bbBase=`http://127.0.0.1:${bbPort}`, mockBase=`http://127.0.0.1:${mockPort}`;
    const bbEnv={...process.env,DATABASE_URL:bbUrl.toString(),NODE_ENV:'test',PORT:String(bbPort),SESSION_SECRET:sessionSecret,ADMIN_EMAILS:'',
      SHIPPING_PROVIDER:'standalone-mock',SHIPPING_API_URL:mockBase,SHIPPING_API_KEY:apiKey,SHIPPING_WEBHOOK_SECRET:webhookSecret};
    const mcEnv={...process.env,MOCK_DATABASE_URL:mockUrl.toString(),MOCK_DATABASE_SCHEMA:mockSchema,MOCK_API_KEY:apiKey,
      MOCK_BLUEBOOK_WEBHOOK_URL:bbBase+'/api/integrations/shipping/webhook',MOCK_BLUEBOOK_WEBHOOK_SECRET:webhookSecret,MOCK_PORT:String(mockPort),MOCK_HOST:'127.0.0.1',MOCK_WEBHOOK_TIMEOUT_MS:'700'};
    // Do not pass the application's database credentials to the carrier child.
    for(const key of ['DATABASE_URL','TEST_DATABASE_URL','SESSION_SECRET','PAYOS_API_KEY','PAYOS_CHECKSUM_KEY'])delete mcEnv[key];
    const startCarrier=async()=>{carrierProcess=child('src/main.cjs',path.join(root,'mock-carrier'),mcEnv);await ready(mockBase,carrierProcess,'/health');};
    const startBackend=async()=>{backendProcess=child('dist/main.js',path.join(root,'backend'),bbEnv);await ready(bbBase,backendProcess,'/api/health');};
    await startCarrier();await startBackend();
    const users=(await db.query(`INSERT INTO users(email,name,role) VALUES('shipping-owner@e2e.local','Owner','customer'),('shipping-admin@e2e.local','Admin','admin'),('shipping-other@e2e.local','Other','customer') RETURNING id`)).rows;
    const owner=users[0].id, actor=users[1].id, other=users[2].id;
    const tokens=new Map(users.map(u=>[u.id,sign({sub:u.id},sessionSecret,{expiresIn:'10m'})]));
    const book=(await db.query('SELECT id FROM books ORDER BY id LIMIT 1')).rows[0].id;
    await db.query('UPDATE books SET stock=100 WHERE id=$1',[book]);
    const request=async(base,route,method='GET',body,headers={})=>{
      const response=await fetch(base+route,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
      return {status:response.status,body:await response.json()};
    };
    const bb=(route,method='GET',body,user=actor)=>request(bbBase,'/api'+route,method,body,{Cookie:'bluebook_session='+tokens.get(user)});
    const mc=(route,method='GET',body,key)=>request(mockBase,route,method,body,{'X-API-Key':apiKey,...(key?{'Idempotency-Key':key}:{})});
    const approved=async()=>{
      const result=await bb('/orders','POST',{idempotencyKey:randomUUID(),paymentMethod:'cod',recipientName:'E2E snapshot',phone:'0900000000',addressLine:'Immutable E2E street',ward:'Ward',district:'District',province:'Province',shippingNote:'Order note',items:[{bookId:book,quantity:1}]},owner);
      assert.equal(result.status,201);const id=result.body.id;
      assert.equal((await bb('/admin/orders/'+id,'PATCH',{status:'approved'})).status,200);return id;
    };
    const createShipment=async id=>{const result=await bb(`/admin/orders/${id}/shipment`,'POST');assert.equal(result.status,201);return result.body;};
    const patch=async(tracking,status)=>{const result=await mc(`/shipments/${tracking}/status`,'PATCH',{status});assert.equal(result.status,200);return result.body;};
    const toOut=async tracking=>{for(const s of ['PICKED_UP','IN_TRANSIT','OUT_FOR_DELIVERY'])assert.equal((await patch(tracking,s)).delivery.state,'SUCCEEDED');};
    const counts=async id=>{
      const row=(await db.query(`SELECT (SELECT COUNT(*)::int FROM shipment_events e JOIN shipments s ON s.id=e.shipment_id WHERE s.order_id=$1) events,
        (SELECT COUNT(*)::int FROM order_status_history WHERE order_id=$1 AND to_status='completed') completions,
        (SELECT COUNT(*)::int FROM user_book_events WHERE order_id=$1 AND event_type='order') recommendations,
        (SELECT COUNT(*)::int FROM notifications WHERE event_key='ORDER:'||$1::text||':completed') notifications`,[id])).rows[0];return row;
    };
    let id,tracking;
    await t.test('approved COD creates one local and remote shipment via HTTP from order snapshot',async()=>{
      id=await approved();const shipment=await createShipment(id);tracking=shipment.trackingCode;
      const remote=(await mc('/shipments/'+tracking)).body;
      assert.equal(remote.orderId,id);assert.equal(remote.status,'CREATED');assert.equal(remote.events.length,1);
      assert.equal(remote.destination.addressLine,'Immutable E2E street');
      assert.equal(remote.codAmount,Number((await db.query('SELECT cash_payable FROM orders WHERE id=$1',[id])).rows[0].cash_payable));
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM shipments WHERE order_id=$1',[id])).rows[0].n,1);
    });
    await t.test('duplicate BlueBook creates return same remote/local identity',async()=>{
      const results=await Promise.all([createShipment(id),createShipment(id)]);
      assert.ok(results.every(x=>x.trackingCode===tracking));assert.equal((await counts(id)).events,1);
    });
    await t.test('paid PayOS contract sends zero COD without invoking a live payment provider',async()=>{
      const paid=await approved();
      // Controlled payment fixture only; production payment code is untouched.
      await db.query("UPDATE orders SET payment_method='payos',payment_deadline_at=NOW()+INTERVAL '1 day' WHERE id=$1",[paid]);
      await db.query("UPDATE payments SET method='payos',status='paid',paid_at=NOW() WHERE order_id=$1",[paid]);
      const shipment=await createShipment(paid);assert.equal((await mc('/shipments/'+shipment.trackingCode)).body.codAmount,0);
    });
    await t.test('same key with changed request conflicts; ambiguous remote create is recovered by BlueBook retry',async()=>{
      const ambiguous=await approved();
      const row=(await db.query('SELECT * FROM orders WHERE id=$1',[ambiguous])).rows[0];
      const payload={orderId:ambiguous,destination:{recipientName:row.shipping_recipient_name,phone:row.shipping_phone,addressLine:row.shipping_address_line,ward:row.shipping_ward,district:row.shipping_district,province:row.shipping_province,note:row.shipping_note},codAmount:Number(row.cash_payable)};
      const key='bluebook-order-'+ambiguous;
      const results=await Promise.all([mc('/shipments','POST',payload,key),mc('/shipments','POST',payload,key)]);
      assert.equal(results[0].status,201);assert.deepEqual(results[0].body,results[1].body);
      assert.equal((await mc('/shipments','POST',{...payload,codAmount:payload.codAmount+1},key)).status,409);
      assert.equal((await createShipment(ambiguous)).trackingCode,results[0].body.trackingCode);
    });
    await t.test('PICKED_UP automatically propagates and full normal flow completes through BlueBook',async()=>{
      assert.equal((await patch(tracking,'PICKED_UP')).delivery.state,'SUCCEEDED');
      assert.equal((await bb(`/orders/${id}/shipping`,'GET',undefined,owner)).body.status,'PICKED_UP');
      for(const status of ['IN_TRANSIT','OUT_FOR_DELIVERY','DELIVERED'])assert.equal((await patch(tracking,status)).delivery.state,'SUCCEEDED');
      assert.equal((await bb(`/orders/${id}/shipping`,'GET',undefined,owner)).body.status,'DELIVERED');
      assert.equal((await bb('/admin/orders/'+id)).body.status,'completed');
      assert.equal((await db.query('SELECT status FROM payments WHERE order_id=$1',[id])).rows[0].status,'paid');
      assert.deepEqual(await counts(id),{events:5,completions:1,recommendations:1,notifications:1});
    });
    await t.test('failed delivery leaves approved order; retry branch then completes',async()=>{
      const retryId=await approved(), shipment=await createShipment(retryId);await toOut(shipment.trackingCode);
      assert.equal((await patch(shipment.trackingCode,'DELIVERY_FAILED')).delivery.state,'SUCCEEDED');
      assert.equal((await bb('/admin/orders/'+retryId)).body.status,'approved');
      assert.equal((await bb(`/admin/orders/${retryId}`,'PATCH',{status:'completed'})).status,400);
      await patch(shipment.trackingCode,'OUT_FOR_DELIVERY');await patch(shipment.trackingCode,'DELIVERED');
      assert.equal((await bb('/admin/orders/'+retryId)).body.status,'completed');
    });
    await t.test('RETURNED does not cancel, refund or restock BlueBook order',async()=>{
      const returnId=await approved(), shipment=await createShipment(returnId);await toOut(shipment.trackingCode);
      const stock=(await db.query('SELECT stock FROM books WHERE id=$1',[book])).rows[0].stock;
      await patch(shipment.trackingCode,'DELIVERY_FAILED');await patch(shipment.trackingCode,'RETURNED');
      assert.equal((await bb('/admin/orders/'+returnId)).body.status,'approved');
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM refunds WHERE order_id=$1',[returnId])).rows[0].n,0);
      assert.equal((await db.query('SELECT stock FROM books WHERE id=$1',[book])).rows[0].stock,stock);
      assert.equal((await db.query('SELECT status FROM payments WHERE order_id=$1',[returnId])).rows[0].status,'unpaid');
    });
    let replayTracking, replayId, failedEvent;
    await t.test('webhook outage preserves committed physical state across carrier process restart',async()=>{
      replayId=await approved();replayTracking=(await createShipment(replayId)).trackingCode;
      await stop(backendProcess);backendProcess=undefined;
      const result=await patch(replayTracking,'PICKED_UP');assert.equal(result.delivery.state,'FAILED');failedEvent=result.eventId;
      await stop(carrierProcess);carrierProcess=undefined;await startCarrier();
      const remote=(await mc('/shipments/'+replayTracking)).body;
      assert.equal(remote.status,'PICKED_UP');assert.equal(remote.events.at(-1).eventId,failedEvent);assert.equal(remote.events.at(-1).attempts,1);
      assert.equal((await db.query('SELECT status FROM shipments WHERE order_id=$1',[replayId])).rows[0].status,'CREATED');
      await startBackend();
      const retry=await mc(`/shipments/${replayTracking}/events/${failedEvent}/retry`,'POST');assert.equal(retry.body.state,'SUCCEEDED');
      const after=(await mc('/shipments/'+replayTracking)).body.events.at(-1);assert.equal(after.eventId,failedEvent);assert.equal(after.attempts,2);
      assert.equal((await bb(`/orders/${replayId}/shipping`,'GET',undefined,owner)).body.status,'PICKED_UP');
    });
    await t.test('replayed delivery and old event do not duplicate BlueBook events/completion effects',async()=>{
      for(const s of ['IN_TRANSIT','OUT_FOR_DELIVERY'])await patch(replayTracking,s);
      const delivered=await patch(replayTracking,'DELIVERED'), before=await counts(replayId);
      await Promise.all([mc(`/shipments/${replayTracking}/events/${delivered.eventId}/retry`,'POST'),mc(`/shipments/${replayTracking}/events/${delivered.eventId}/retry`,'POST')]);
      await mc(`/shipments/${replayTracking}/events/${failedEvent}/retry`,'POST');
      assert.deepEqual(await counts(replayId),before);assert.deepEqual(before,{events:5,completions:1,recommendations:1,notifications:1});
    });
    await t.test('invalid carrier transition rejected before callback/event mutation',async()=>{
      const before=(await mc('/shipments/'+replayTracking)).body.events;
      assert.equal((await mc(`/shipments/${replayTracking}/status`,'PATCH',{status:'PICKED_UP'})).status,400);
      assert.deepEqual((await mc('/shipments/'+replayTracking)).body.events,before);
    });
    await t.test('carrier unavailable during create leaves approved order intact and retry succeeds',async()=>{
      const fixture=await approved();
      await stop(carrierProcess);carrierProcess=undefined;
      assert.equal((await bb('/admin/orders/'+fixture+'/shipment','POST')).status,502);
      assert.equal((await bb('/admin/orders/'+fixture)).body.status,'approved');
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM shipments WHERE order_id=$1',[fixture])).rows[0].n,0);
      await startCarrier();
      const shipment=await createShipment(fixture);assert.equal(shipment.status,'CREATED');
    });
    await t.test('pending cancellation rejects DELIVERED without rolling back physical carrier state; explicit replay resolves',async()=>{
      const fixture=await approved(),shipment=await createShipment(fixture);await toOut(shipment.trackingCode);
      const cancellation=await bb('/orders/'+fixture+'/cancellation-requests','POST',{reason:'Controlled pending cancellation'},owner);
      assert.equal(cancellation.status,201);
      const delivered=await patch(shipment.trackingCode,'DELIVERED');
      assert.equal(delivered.delivery.state,'FAILED');assert.equal(delivered.delivery.httpStatus,400);
      assert.equal((await mc('/shipments/'+shipment.trackingCode)).body.status,'DELIVERED');
      assert.equal((await bb('/orders/'+fixture+'/shipping','GET',undefined,owner)).body.status,'OUT_FOR_DELIVERY');
      assert.equal((await bb('/admin/orders/'+fixture)).body.status,'approved');
      assert.equal((await counts(fixture)).events,4);
      assert.equal((await bb('/admin/cancellation-requests/'+cancellation.body.id,'PATCH',{approve:false,note:'Keep approved order for controlled delivery'})).status,200);
      const replay=await mc('/shipments/'+shipment.trackingCode+'/events/'+delivered.eventId+'/retry','POST');
      assert.equal(replay.body.state,'SUCCEEDED');
      assert.equal((await mc('/shipments/'+shipment.trackingCode)).body.status,'DELIVERED');
      assert.equal((await bb('/admin/orders/'+fixture)).body.status,'completed');
      assert.deepEqual(await counts(fixture),{events:5,completions:1,recommendations:1,notifications:1});
    });
    await t.test('BlueBook ownership/auth stays enforced; carrier database role cannot access BlueBook tables',async()=>{
      assert.equal((await bb(`/orders/${id}/shipping`,'GET',undefined,other)).status,404);
      assert.equal((await bb(`/admin/orders/${id}/shipment`,'POST',undefined,owner)).status,403);
      const restricted=new Pool({connectionString:mockUrl.toString()});
      try { await assert.rejects(restricted.query(`SELECT id FROM ${bbSchema}.orders LIMIT 1`),error=>error.code==='42501'); }
      finally {await restricted.end();}
      const carrierRead=(await mc('/shipments/'+tracking)).body;
      assert.equal('requestHash' in carrierRead,false);assert.equal('idempotencyKey' in carrierRead,false);
    });
  } finally {
    await stop(backendProcess);await stop(carrierProcess);await db.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${bbSchema} CASCADE`);await admin.query(`DROP SCHEMA IF EXISTS ${mockSchema} CASCADE`);
    if(roleCreated)await admin.query(`DROP ROLE ${mockRole}`);
    await admin.end();
  }
});
