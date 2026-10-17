const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
function load(file) {
  const m = new Module(file, module);
  m.filename = file;
  m.paths = Module._nodeModulePaths(path.dirname(file));
  const original = m.require.bind(m);
  m.require = name => name.startsWith('.') ? load(path.resolve(path.dirname(file), name + '.ts')) : original(name);
  m._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, file);
  return m.exports;
}
const { paymentPresentation: view } = load(path.resolve(__dirname, '../src/pages/paymentPresentation.ts'));
const state = (status, orderStatus = 'pending') => ({ orderStatus, payment: status ? { status } : null });
test('missing or nonnumeric context never claims a pending transaction', () => {
  for (const id of [0, NaN]) for (const cancel of [false, true]) assert.equal(view(id, null, '', cancel).kind, 'missing');
});
test('initial lookup and lookup failure are distinct from genuine payment pending', () => {
  assert.equal(view(1, null, '', false).kind, 'loading');
  assert.equal(view(1, null, 'Not found', false).kind, 'unavailable');
  assert.equal(view(1, state('pending'), '', false).kind, 'pending');
});
test('paid does not imply that a fulfilled or cancelled order awaits confirmation', () => {
  for (const status of ['completed', 'cancelled', 'rejected', 'approved']) {
    const result = view(1, state('paid', status), '', false);
    assert.equal(result.kind, 'paid');
    assert.doesNotMatch(result.description, /đang chờ cửa hàng xác nhận/);
  }
  assert.match(view(1, state('paid', 'cancelled'), '', false).description, /Đã hủy.*hoàn tiền/);
});
test('all supported payment outcomes retain their distinct meaning', () => {
  for (const status of ['unpaid', 'failed', 'expired']) assert.equal(view(1, state(status), '', false).kind, status);
  assert.equal(view(1, state('cancelled'), '', false).kind, 'payment-cancelled');
  assert.equal(view(1, state(null), '', false).kind, 'no-record');
});
test('cancel return does not turn failed or paid facts into pending', () => {
  assert.equal(view(1, state('pending'), '', true).kind, 'stopped');
  assert.equal(view(1, state('failed'), '', true).kind, 'failed');
  assert.equal(view(1, state('paid'), '', true).kind, 'paid');
});
test('order cancellation and rejection are expressed separately from payment failure', () => {
  assert.equal(view(1, state('unpaid', 'cancelled'), '', false).kind, 'cancelled');
  assert.equal(view(1, state('unpaid', 'rejected'), '', false).kind, 'rejected');
});
