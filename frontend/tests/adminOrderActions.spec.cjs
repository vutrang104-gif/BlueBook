const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { StaticRouter } = require('react-router-dom/server');

const compile = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
}).outputText, file);
function load(relative, overrides) {
  const file = path.resolve(__dirname, relative), module = new Module(file, moduleParent);
  module.filename = file; module.paths = Module._nodeModulePaths(path.dirname(file));
  const original = module.require.bind(module);
  module.require = name => Object.hasOwn(overrides, name) ? overrides[name] : original(name);
  const saved = { '.ts': require.extensions['.ts'], '.tsx': require.extensions['.tsx'] };
  try {
    require.extensions['.ts'] = compile; require.extensions['.tsx'] = compile;
    compile(module, file);
  } finally {
    for (const [extension, handler] of Object.entries(saved)) {
      if (handler) require.extensions[extension] = handler; else delete require.extensions[extension];
    }
  }
  return module.exports;
}
const moduleParent = module;
const baseOrder = {
  id: 42, status: 'pending', created_at: '2026-10-17T01:00:00Z',
  customer_name: 'Fixture', phone: '0900000000', address: 'Fixture address',
  items: [], payment_method: 'cod', payment: { status: 'unpaid', amount: 100000 },
  total: 100000, cash_payable: 100000, status_history: [],
};
function fixture(status = 'pending', shipmentStatus = null, extra = {}) {
  let currentOrder = { ...baseOrder, status, ...extra }, cursor = 0;
  const slots = [], updates = [], reviews = [], creates = [], reads = [];
  const shipment = shipmentStatus ? {
    provider: 'standalone-mock', trackingCode: 'BB-ACTION-TEST', status: shipmentStatus,
    createdAt: baseOrder.created_at, updatedAt: baseOrder.created_at,
    events: [{ status: shipmentStatus, description: null, occurredAt: baseOrder.created_at }],
  } : null;
  const shipping = { state: { kind: shipment ? 'ready' : 'empty', shipment, error: '' }, creating: false,
    refresh: async () => {}, create: async () => { creates.push(currentOrder.id); } };
  const { OrderShippingSection } = load('../src/features/shipping/OrderShippingSection.tsx', {
    './useOrderShipment': { useOrderShipment: () => shipping },
  });
  const { OrderDetailPage } = load('../src/admin/pages/OrderDetailPage.tsx', {
    react: { ...React, useEffect() {}, useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = index === 0 ? currentOrder : initial;
      return [slots[index], value => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }];
    } },
    'react-router-dom': { Link: 'a', useParams: () => ({ id: '42' }) },
    '../../components/Toast': { useToast: () => ({ success() {}, error() {} }) },
    '../../features/shipping/OrderShippingSection': { OrderShippingSection },
    '../api': { adminApi: {
      order: async id => { reads.push(id); return currentOrder; },
      updateOrder: async (...args) => { updates.push(args); currentOrder = { ...currentOrder, status: args[1] }; return currentOrder; },
      reviewCancellation: async (...args) => { reviews.push(args); },
    } },
  });
  const render = () => { cursor = 0; return OrderDetailPage(); };
  const html = () => renderToStaticMarkup(React.createElement(StaticRouter, null, render()));
  return { render, html, updates, reviews, reads, creates, shipping, OrderShippingSection,
    setServerOrder: value => { currentOrder = { ...currentOrder, ...value }; } };
}
function nodes(tree, result = []) {
  React.Children.forEach(tree, child => {
    if (!React.isValidElement(child)) return;
    result.push(child); nodes(child.props.children, result);
  }); return result;
}
function buttons(html) {
  return [...html.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)].map(match => match[1].replace(/<[^>]+>/g, '').trim());
}
function click(view, label, modal = false) {
  const tree = view.render();
  const root = modal ? nodes(tree).find(node => node.props.title?.endsWith('đơn #0042?')) : tree;
  const button = nodes(root).find(node => node.type === 'button' && node.props.children === label);
  assert.ok(button, `Expected button: ${label}`); return button.props.onClick();
}
const assertNoComplete = view => assert.ok(!buttons(view.html()).includes('Hoàn tất'));

test('pending exposes approve/reject, with neither cancel nor manual completion', () => {
  const names = buttons(fixture().html());
  assert.ok(names.includes('Xác nhận')); assert.ok(names.includes('Từ chối'));
  assert.ok(!names.includes('Hủy đơn')); assert.ok(!names.includes('Hoàn tất'));
});
test('approved without shipment preserves eligible create and cancellation, without reject/complete', () => {
  const view = fixture('approved'), html = view.html(), names = buttons(html);
  assert.ok(names.includes('Tạo vận đơn')); assert.ok(names.includes('Hủy đơn'));
  assert.ok(!names.includes('Từ chối')); assertNoComplete(view);
  assert.match(html, /<button(?=[^>]*data-action)(?![^>]*disabled)[^>]*><span[^>]*>Tạo vận đơn/);
});
for (const status of ['CREATED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERY_FAILED', 'RETURNED']) {
  test(`approved/${status} has tracking but no manual completion or inferred cancellation/refund`, () => {
    const view = fixture('approved', status), html = view.html();
    assertNoComplete(view); assert.ok(!buttons(html).includes('Từ chối'));
    assert.match(html, /class="bo-status approved">Đã xác nhận/);
    assert.match(html, /BB-ACTION-TEST/); assert.doesNotMatch(html, /Đã hủy|đã hủy|đã hoàn tiền/i);
    assert.deepEqual(view.updates, []);
  });
}
test('DELIVERED/completed renders authoritative completed order without pending/cancel/complete actions', () => {
  const view = fixture('completed', 'DELIVERED'), html = view.html();
  assert.match(html, /class="bo-status completed">Hoàn tất/);
  for (const name of ['Xác nhận', 'Từ chối', 'Hủy đơn', 'Hoàn tất']) assert.ok(!buttons(html).includes(name));
});
for (const status of ['rejected', 'cancelled']) test(`${status} exposes no pending, cancellation or completion actions`, () => {
  const names = buttons(fixture(status).html());
  for (const name of ['Xác nhận', 'Từ chối', 'Hủy đơn', 'Hoàn tất']) assert.ok(!names.includes(name));
});
test('reject confirmation preserves reason and sends pending -> rejected, distinct from cancelled', async () => {
  const view = fixture(); click(view, 'Từ chối');
  nodes(view.render()).find(node => node.type === 'textarea').props.onChange({ target: { value: 'Cannot accept order' } });
  await click(view, 'Xác nhận', true);
  assert.deepEqual(view.updates, [[42, 'rejected', 'Cannot accept order']]);
});
test('approval confirmation still sends pending -> approved and reveals shipment creation', async () => {
  const view = fixture(); click(view, 'Xác nhận'); await click(view, 'Xác nhận', true);
  await Promise.resolve();
  assert.deepEqual(view.updates, [[42, 'approved', '']]);
  assert.ok(buttons(view.html()).includes('Tạo vận đơn')); assertNoComplete(view);
});
test('approved cancellation retains its existing reason and cancelled transition', async () => {
  const view = fixture('approved'); click(view, 'Hủy đơn');
  nodes(view.render()).find(node => node.type === 'textarea').props.onChange({ target: { value: 'Stop accepted order' } });
  await click(view, 'Xác nhận', true);
  assert.deepEqual(view.updates, [[42, 'cancelled', 'Stop accepted order']]);
});
test('cancellation-request rejection remains separate from rejecting an order', async () => {
  const view = fixture('approved', null, { cancellation_request: { id: 9, status: 'pending', reason: 'Customer request' } });
  const original = global.prompt; global.prompt = () => 'Continue processing';
  try { await click(view, 'Từ chối'); } finally { if (original) global.prompt = original; else delete global.prompt; }
  assert.deepEqual(view.reviews, [[9, false, 'Continue processing']]); assert.deepEqual(view.updates, []);
});
test('shipment refresh only reads backend order completion; never sends a completed update', async () => {
  const view = fixture('approved', 'DELIVERED'); assertNoComplete(view);
  assert.match(view.html(), /class="bo-status approved">Đã xác nhận/);
  view.setServerOrder({ status: 'completed' });
  await nodes(view.render()).find(node => node.type === view.OrderShippingSection).props.onOrderRefresh();
  assert.match(view.html(), /class="bo-status completed">Hoàn tất/);
  assert.deepEqual(view.reads, [42]); assert.deepEqual(view.updates, []); assertNoComplete(view);
});
