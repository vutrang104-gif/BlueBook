const assert = require('node:assert/strict');
const { test } = require('node:test');
const { randomBytes } = require('node:crypto');
const { createServer } = require('node:http');
const { Pool } = require('pg');
const { loadConfig } = require('../src/config.cjs');
const { normalizeCreate, hashRequest, assertTransition } = require('../src/domain.cjs');
const { openDatabase } = require('../src/database.cjs');
const { createCarrierServer } = require('../src/server.cjs');
require('dotenv').config({ path: require('node:path').join(__dirname, '../.env'), quiet: true });

const input = { orderId: 42, destination: { recipientName: 'Snapshot', phone: '0900000000', addressLine: 'Street' }, codAmount: 800 };
const listen = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)));
const close = server => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));

test('canonical payload hash ignores object key order and normalizes optional fields/whitespace', () => {
  assert.equal(hashRequest(normalizeCreate(input)), hashRequest(normalizeCreate({ codAmount:800, destination:{ note:'', province:'', district:'', ward:'', addressLine:' Street ', phone:'0900000000', recipientName:'Snapshot' }, orderId:42 })));
  assert.notEqual(hashRequest(normalizeCreate(input)), hashRequest(normalizeCreate({ ...input, codAmount: 0 })));
});
test('create validation rejects invalid monetary/reference/snapshot values', () => {
  for (const value of [null, {}, {...input,codAmount:-1}, {...input,codAmount:0.1}, {...input,orderId:0}, {...input,orderId:2147483648}, {...input,destination:{...input.destination,phone:' '}}, {...input,destination:{...input.destination,note:'x'.repeat(501)}}]) assert.throws(() => normalizeCreate(value));
});
test('all status pairs match the exact external contract', () => {
  const expected = { CREATED:['PICKED_UP'], PICKED_UP:['IN_TRANSIT'], IN_TRANSIT:['OUT_FOR_DELIVERY'], OUT_FOR_DELIVERY:['DELIVERED','DELIVERY_FAILED'], DELIVERY_FAILED:['OUT_FOR_DELIVERY','RETURNED'], DELIVERED:[], RETURNED:[] };
  for (const [from, allowed] of Object.entries(expected)) for (const to of Object.keys(expected)) {
    if (allowed.includes(to)) assert.doesNotThrow(() => assertTransition(from,to));
    else assert.throws(() => assertTransition(from,to));
  }
});
test('configuration fails closed and does not accept unsafe schema or webhook URL', () => {
  const base = { MOCK_DATABASE_URL:'postgresql://localhost/test',MOCK_API_KEY:'test-config-value',MOCK_BLUEBOOK_WEBHOOK_SECRET:'test-config-value',MOCK_BLUEBOOK_WEBHOOK_URL:'http://localhost/callback' };
  assert.equal(loadConfig(base).port, 4010);
  for (const patch of [{MOCK_DATABASE_URL:''},{MOCK_API_KEY:''},{MOCK_BLUEBOOK_WEBHOOK_SECRET:''},{MOCK_DATABASE_SCHEMA:'public; DROP TABLE anything'},{MOCK_BLUEBOOK_WEBHOOK_URL:'file:///callback'},{MOCK_PORT:'99999'}]) assert.throws(() => loadConfig({...base,...patch}));
});

test('carrier PostgreSQL + HTTP: durable idempotency, transition commits, delivery metadata and retry', async t => {
  const databaseUrl = process.env.MOCK_TEST_DATABASE_URL || process.env.TEST_DATABASE_URL;
  assert.ok(databaseUrl, 'Set MOCK_TEST_DATABASE_URL to a disposable/local PostgreSQL connection');
  assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(databaseUrl).hostname), 'Tests use local PostgreSQL only');
  const schema = `bb_mock_test_${randomBytes(8).toString('hex')}`, admin = new Pool({connectionString:databaseUrl});
  const key = randomBytes(24).toString('hex'), secret = randomBytes(24).toString('hex');
  const callbacks = [];
  let fail = false, db, server;
  const receiver = createServer(async (req,res) => {
    assert.equal(req.headers['x-shipping-webhook-secret'],secret);
    let raw=''; for await (const chunk of req) raw+=chunk;
    callbacks.push(JSON.parse(raw)); res.writeHead(fail ? 503 : 200); res.end('{}');
  });
  try {
    const webhookUrl = await listen(receiver), config = {schema,databaseUrl,apiKey:key,webhookSecret:secret,webhookUrl,timeout:1000};
    db = await openDatabase(config); server = createCarrierServer(db,config); let base = await listen(server);
    const http = async (path, method='GET', body, idempotencyKey, apiKey=key) => {
      const res = await fetch(base+path,{method,headers:{'X-API-Key':apiKey,...(body?{'Content-Type':'application/json'}:{}),...(idempotencyKey?{'Idempotency-Key':idempotencyKey}:{})},body:body?JSON.stringify(body):undefined});
      return {status:res.status,body:await res.json()};
    };
    let receipt;
    await t.test('all operator/read/create/retry endpoints require API authentication', async () => {
      for (const [path,method] of [['/shipments','POST'],['/shipments/BB-none','GET'],['/shipments/BB-none/status','PATCH'],['/shipments/BB-none/events/no-event/retry','POST']]) assert.equal((await http(path,method,undefined,undefined,'wrong')).status,401);
    });
    await t.test('concurrent identical creates persist exactly one shipment, event and stable receipt', async () => {
      const results=await Promise.all(Array.from({length:5},()=>http('/shipments','POST',input,'bluebook-order-42')));
      assert.ok(results.every(r=>r.status===201)); receipt=results[0].body;
      assert.ok(results.every(r=>JSON.stringify(r.body)===JSON.stringify(receipt)));
      assert.match(receipt.trackingCode,/^BB-[A-F0-9]+$/);
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM mock_shipments')).rows[0].n,1);
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM mock_shipment_events')).rows[0].n,1);
      assert.equal(callbacks.length,0);
    });
    await t.test('same key/different logical request conflicts; canonical equivalent returns receipt', async () => {
      assert.equal((await http('/shipments','POST',{...input,codAmount:0},'bluebook-order-42')).status,409);
      assert.deepEqual((await http('/shipments','POST',{...input,destination:{...input.destination,ward:''}},'bluebook-order-42')).body,receipt);
    });
    await t.test('invalid/skipped transition rejected before state/event change or callback', async () => {
      assert.equal((await http(`/shipments/${receipt.trackingCode}/status`,'PATCH',{status:'DELIVERED'})).status,400);
      assert.equal(callbacks.length,0);
      const read=await http('/shipments/'+receipt.trackingCode);assert.equal(read.body.status,'CREATED');assert.equal(read.body.events.length,1);
    });
    let failedEvent;
    await t.test('physical state commits despite callback failure; error metadata is safe and durable', async () => {
      fail=true;
      const result=await http(`/shipments/${receipt.trackingCode}/status`,'PATCH',{status:'PICKED_UP',description:'Picked up'});
      assert.equal(result.status,200);assert.equal(result.body.shipment.status,'PICKED_UP');assert.equal(result.body.delivery.state,'FAILED');
      failedEvent=result.body.eventId;
      const event=result.body.shipment.events.at(-1);assert.equal(event.attempts,1);assert.equal(event.lastHttpStatus,503);assert.equal(event.lastErrorCode,'HTTP_REJECTED');
      assert.equal(JSON.stringify(result.body).includes(secret),false);assert.equal(JSON.stringify(result.body).includes(key),false);
    });
    await t.test('restart preserves shipment, immutable receipt and pending callback; retry reuses payload', async () => {
      await close(server);server=undefined;await db.end();db=await openDatabase(config);server=createCarrierServer(db,config);base=await listen(server);
      assert.deepEqual((await http('/shipments','POST',input,'bluebook-order-42')).body,receipt);
      fail=false;const retry=await http(`/shipments/${receipt.trackingCode}/events/${failedEvent}/retry`,'POST');
      assert.equal(retry.body.state,'SUCCEEDED');assert.equal(retry.body.attempts,2);assert.deepEqual(callbacks[0],callbacks[1]);
      await http(`/shipments/${receipt.trackingCode}/events/${failedEvent}/retry`,'POST');assert.deepEqual(callbacks[1],callbacks[2]);
    });
    await t.test('later callbacks wait for failed predecessor; retry drains explicitly in event order', async () => {
      fail=true;const a=await http(`/shipments/${receipt.trackingCode}/status`,'PATCH',{status:'IN_TRANSIT'});const before=callbacks.length;
      const b=await http(`/shipments/${receipt.trackingCode}/status`,'PATCH',{status:'OUT_FOR_DELIVERY'});
      assert.equal(b.body.shipment.status,'OUT_FOR_DELIVERY');assert.equal(b.body.delivery.blockedByEventId,a.body.eventId);assert.equal(callbacks.length,before);
      fail=false;await http(`/shipments/${receipt.trackingCode}/events/${a.body.eventId}/retry`,'POST');
      await http(`/shipments/${receipt.trackingCode}/events/${b.body.eventId}/retry`,'POST');
      assert.equal((await http('/shipments/'+receipt.trackingCode)).body.events.at(-1).deliveryState,'SUCCEEDED');
    });
    await t.test('read never exposes request hashes/idempotency keys/secrets; creation receipt cannot be retried', async () => {
      const read=await http('/shipments/'+receipt.trackingCode);
      for(const field of ['requestHash','request_hash','idempotencyKey','idempotency_key','apiKey','webhookSecret'])assert.equal(field in read.body,false);
      assert.equal((await http(`/shipments/${receipt.trackingCode}/events/${read.body.events[0].eventId}/retry`,'POST')).status,409);
      assert.equal((await http(`/shipments/${receipt.trackingCode}/events/not-a-uuid/retry`,'POST')).status,400);
      assert.equal((await http('/shipments/BB-unknown')).status,404);
    });
  } finally {
    if(server)await close(server);if(db)await db.end();await close(receiver);
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);await admin.end();
  }
});
