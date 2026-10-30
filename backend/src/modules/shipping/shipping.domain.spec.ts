import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { SHIPPING_STATUSES, SHIPPING_TRANSITIONS, assertShippingTransition } from './shipping.domain';
import { HttpShippingProvider } from './shipping.provider';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { ShippingWebhookGuard } from './shipping.webhook.guard';

test('shipping transition function accepts exactly the seven allowed edges', () => {
  let edges = 0;
  for (const from of SHIPPING_STATUSES) for (const to of SHIPPING_STATUSES) {
    if (SHIPPING_TRANSITIONS[from].includes(to)) { assert.doesNotThrow(() => assertShippingTransition(from, to)); edges++; }
    else assert.throws(() => assertShippingTransition(from, to));
  }
  assert.equal(edges, 7);
});

test('webhook fails closed with absent configuration, invalid or missing header', () => {
  const secret = randomBytes(24).toString('hex');
  const context = (value?: unknown): any => ({ switchToHttp: () => ({ getRequest: () => ({ headers: { 'x-shipping-webhook-secret': value } }) }) });
  assert.throws(() => new ShippingWebhookGuard({get:()=>undefined} as any).canActivate(context()), (e: any) => e.getStatus() === 503);
  const guard = new ShippingWebhookGuard({get:()=>secret} as any);
  for (const supplied of [undefined, '', 'wrong', [secret]]) assert.throws(() => guard.canActivate(context(supplied)), (e: any) => e.getStatus() === 401);
  assert.equal(guard.canActivate(context(secret)), true);
});

test('HTTP adapter sends configured authentication, stable idempotency key and snapshot; validates response without leaking secrets', async () => {
  const apiKey = randomBytes(24).toString('hex');
  let mode = 'ok', calls = 0;
  const server = createServer(async (req, res) => {
    calls++;
    assert.equal(req.url, '/carrier/shipments'); assert.equal(req.method, 'POST');
    assert.equal(req.headers['x-api-key'], apiKey); assert.equal(req.headers['idempotency-key'], 'bluebook-order-42');
    let body = ''; for await (const chunk of req) body += chunk;
    assert.equal(JSON.parse(body).codAmount, 800); assert.equal(JSON.parse(body).destination.addressLine, 'Snapshot Street');
    res.setHeader('Content-Type', 'application/json');
    if (mode === 'error') { res.statusCode = 500; res.end(JSON.stringify({confidential:apiKey})); return; }
    if (mode === 'redirect') { res.statusCode = 302; res.setHeader('Location', '/should-not-follow'); res.end(); return; }
    res.end(JSON.stringify({ externalShipmentId:'external-42', trackingCode:'tracking-42', status:mode==='bad'?'DELIVERED':'CREATED', occurredAt:mode==='bad-date'?'2026-02-30T01:00:00Z':'2026-10-17T01:00:00Z', rawConfidential:apiKey }));
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = (server.address() as {port:number}).port;
    const values: Record<string,string> = { SHIPPING_PROVIDER:'mock-contract', SHIPPING_API_URL:`http://127.0.0.1:${port}/carrier`, SHIPPING_API_KEY:apiKey };
    const provider = new HttpShippingProvider({get:(key:string)=>values[key]} as any);
    const input = { orderId:42, destination:{recipientName:'Snapshot',phone:'0900000000',addressLine:'Snapshot Street',ward:'',district:'',province:'',note:''},codAmount:800 };
    assert.equal(provider.name(), 'mock-contract');
    const created = await provider.create(input);
    assert.deepEqual(created, {externalShipmentId:'external-42',trackingCode:'tracking-42',status:'CREATED',occurredAt:'2026-10-17T01:00:00Z'});
    await provider.create(input);
    for (mode of ['bad','bad-date','error','redirect']) await assert.rejects(provider.create(input), (e:any) => e.getStatus()===502 && !JSON.stringify(e.getResponse()).includes(apiKey));
    assert.equal(calls, 6);
    delete values.SHIPPING_API_KEY;
    await assert.rejects(provider.create(input), (e:any)=>e.getStatus()===503);
    values.SHIPPING_API_URL='file:///no-provider';
    await assert.rejects(provider.create(input), (e:any)=>e.getStatus()===503);
    delete values.SHIPPING_PROVIDER;
    assert.throws(()=>provider.name(), (e:any)=>e.getStatus()===503);
  } finally { await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve())); }
});
