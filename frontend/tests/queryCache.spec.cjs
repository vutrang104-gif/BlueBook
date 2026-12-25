const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const modules = new Map();
function load(file) {
  file = path.resolve(__dirname, file);
  if (modules.has(file)) return modules.get(file).exports;
  const compiled = new Module(file, module);
  compiled.filename = file;
  compiled.paths = Module._nodeModulePaths(path.dirname(file));
  modules.set(file, compiled);
  compiled.require = name => name.startsWith('.')
    ? load(path.resolve(path.dirname(file), `${name}.ts`))
    : require(name);
  compiled._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, file);
  return compiled.exports;
}

const { queryClient, clearAccountQueries } = load('../src/services/queryClient.ts');
const { bookListQuery, bookDetailQuery, fetchBooks, fetchBookQuotes } = load('../src/services/books.ts');
const { api, categoriesQuery, savedVouchersQuery, usedVouchersQuery, promotionsQuery, ordersQuery } = load('../src/services/api.ts');
const { adminApi } = load('../src/admin/api.ts');
const { request } = load('../src/services/httpClient.ts');
const { ApiError } = load('../src/services/ApiError.ts');

function mockRequests(t) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options = {}) => {
    calls.push({ url, method: options.method ?? 'GET' });
    return new Response(JSON.stringify({ items: [], call: calls.length }), { status: 200 });
  });
  t.after(() => queryClient.clear());
  return calls;
}

test('catalog shares identical requests and distinguishes pages and filters', async t => {
  const calls = mockRequests(t);
  const [first, second] = await Promise.all([fetchBooks(' book ', '', 10), fetchBooks('book', '', 10)]);
  assert.deepEqual(first, second);
  assert.equal(calls.length, 1);
  await fetchBooks('book', '', 10);
  assert.equal(calls.length, 1);
  await fetchBooks('book', '', 10, 2);
  await fetchBooks('book', '', 10, 1, { maxPrice: 120000 });
  assert.equal(calls.length, 3);
  assert.equal(bookListQuery().staleTime, 120_000);
  assert.equal(bookDetailQuery(1).staleTime, 60_000);
  assert.equal(categoriesQuery().staleTime, 900_000);
});

test('private caches are user-scoped and cleared independently of public data', async t => {
  const calls = mockRequests(t);
  const first = await queryClient.fetchQuery(savedVouchersQuery(1));
  const second = await queryClient.fetchQuery(savedVouchersQuery(2));
  assert.notDeepEqual(first, second);
  await queryClient.fetchQuery(usedVouchersQuery(1));
  await queryClient.fetchQuery(ordersQuery(1));
  await fetchBooks();
  clearAccountQueries();
  assert.equal(queryClient.getQueryData(savedVouchersQuery(1).queryKey), undefined);
  assert.equal(queryClient.getQueryData(savedVouchersQuery(2).queryKey), undefined);
  assert.equal(queryClient.getQueryData(usedVouchersQuery(1).queryKey), undefined);
  assert.equal(queryClient.getQueryData(ordersQuery(1).queryKey), undefined);
  assert.notEqual(queryClient.getQueryData(bookListQuery().queryKey), undefined);
  await queryClient.fetchQuery(savedVouchersQuery(1));
  assert.equal(calls.length, 6);
});

test('successful admin edits and voucher writes invalidate affected cached data', async t => {
  const calls = mockRequests(t);
  const list = bookListQuery();
  const wallet = savedVouchersQuery(1);
  const promos = promotionsQuery();
  await queryClient.fetchQuery(list);
  await queryClient.fetchQuery(wallet);
  await queryClient.fetchQuery(promos);
  await adminApi.saveBook({ title: 'Updated', author_ids: [1], description: '', price: 100000, category_slug: 'books', images: [] }, 1);
  assert.equal(queryClient.getQueryState(list.queryKey).isInvalidated, true);
  assert.equal(queryClient.getQueryState(wallet.queryKey).isInvalidated, false);
  await fetchBooks();
  assert.equal(calls.filter(call => call.url.startsWith('/api/books?')).length, 2);
  await api.saveVoucher('DEMO');
  assert.equal(queryClient.getQueryState(wallet.queryKey).isInvalidated, true);
  await adminApi.setPromotionActive(1, false);
  assert.equal(queryClient.getQueryState(promos.queryKey).isInvalidated, true);
});

test('checkout quotes, stock reconciliation and voucher eligibility always call the server', async t => {
  const calls = mockRequests(t);
  const items = [{ bookId: 1, quantity: 1 }];
  for (let attempt = 0; attempt < 2; attempt++) {
    await fetchBookQuotes([1]);
    await api.quoteOrder({ items, voucherCode: 'DEMO' });
    await api.voucherCandidates(items);
  }
  assert.equal(calls.length, 6);
  assert.ok(calls.every(call => call.method === 'POST'));
});

test('shared API client preserves cookies, custom headers and multipart boundaries', async t => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url, options });
    return new Response(JSON.stringify({ success: true }));
  });
  await request('/api/example', { method: 'POST', body: JSON.stringify({ value: 1 }), headers: new Headers({ 'X-Test': 'custom' }) });
  assert.equal(requests[0].options.credentials, 'include');
  assert.equal(requests[0].options.headers.get('X-Test'), 'custom');
  assert.equal(requests[0].options.headers.get('Content-Type'), 'application/json');
  await api.uploadAvatar(new File(['image'], 'avatar.png', { type: 'image/png' }));
  assert.ok(requests[1].options.body instanceof FormData);
  assert.equal(requests[1].options.headers.has('Content-Type'), false);
  assert.equal(requests[1].options.body.get('file').name, 'avatar.png');
  await adminApi.uploadImages([new File(['image'], 'cover.png', { type: 'image/png' })]);
  assert.equal(requests[2].options.headers.has('Content-Type'), false);
  assert.equal(requests[2].options.body.getAll('files').length, 1);
});

test('shared API client preserves business error codes and handles empty, invalid and aborted responses', async t => {
  const abort = new DOMException('Aborted', 'AbortError');
  const responses = [
    new Response(JSON.stringify({ code: 'PROMOTION_EXPIRED', message: ['Expired', 'Choose another'] }), { status: 400 }),
    new Response(null, { status: 204 }),
    new Response('not-json', { status: 200 }),
    new TypeError('network failure'),
    abort,
  ];
  t.mock.method(globalThis, 'fetch', async () => {
    const result = responses.shift();
    if (result instanceof Error) throw result;
    return result;
  });
  await assert.rejects(request('/api/example'), error => error instanceof ApiError && error.status === 400 && error.code === 'PROMOTION_EXPIRED' && error.messages.length === 2);
  assert.equal(await request('/api/example'), undefined);
  await assert.rejects(request('/api/example'), error => error instanceof ApiError && error.status === 200);
  await assert.rejects(request('/api/example'), error => error instanceof ApiError && error.status === 0);
  await assert.rejects(request('/api/example'), error => error === abort);
});
