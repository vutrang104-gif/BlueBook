const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const helperPath = path.resolve(__dirname, '../src/features/store/cartState.ts');
const helperModule = new Module(helperPath, module);
helperModule.filename = helperPath;
helperModule.paths = Module._nodeModulePaths(path.dirname(helperPath));
const availabilityPath = path.resolve(__dirname, '../src/features/store/bookAvailability.ts');
const availabilityModule = new Module(availabilityPath, module);
availabilityModule._compile(ts.transpile(fs.readFileSync(availabilityPath, 'utf8'), { module: ts.ModuleKind.CommonJS }), availabilityPath);
helperModule.require = name => name === './bookAvailability' ? availabilityModule.exports : require(name);
helperModule._compile(ts.transpile(fs.readFileSync(helperPath, 'utf8'), {
  module: ts.ModuleKind.CommonJS,
  target: ts.ScriptTarget.ES2022,
}), helperPath);
const { addCartBook, cartLineAvailability, cartLineAvailabilityLabel, createCartReconcileSequence, mergeCartQuote } = helperModule.exports;

function line(id, quantity = 1, stock = 8, active = true) {
  return { quantity, book: { id, title: `Book ${id}`, stock, is_active: active } };
}

test('refresh marks rescheduled, cancelled and category-inactive cart lines unavailable', () => {
  for (const fields of [
    { release_status: 'scheduled', is_upcoming: true, is_purchasable: false },
    { release_status: 'cancelled' }, { category_is_active: false },
    { is_active: false }, { stock: 0 }, { stock: 1 },
  ]) {
    const sequence = createCartReconcileSequence();
    const current = [line(1, 2)];
    const result = sequence.apply(sequence.begin(), current, [1], [{ ...current[0].book, ...fields }]);
    assert.deepEqual(result.unavailableIds, [1]);
    assert.notEqual(cartLineAvailability(result.cart[0]), 'available');
  }
});

test('server release eligibility blocks upcoming books while existing sale books remain available', () => {
  const upcoming=line(1);
  upcoming.book.is_purchasable=false;
  assert.equal(cartLineAvailability(upcoming),'inactive');
  assert.equal(cartLineAvailability(line(2)),'available');
  upcoming.book.is_purchasable=true;
  assert.equal(cartLineAvailability(upcoming),'available');
});

test('delayed quote preserves a book added while reconciliation waits', () => {
  const current = [line(1), line(2)];
  const merged = mergeCartQuote(current, [1], [{ ...current[0].book, stock: 7 }]);
  assert.deepEqual(merged.map(item => item.book.id), [1, 2]);
  assert.equal(merged[0].book.stock, 7);
});

test('delayed quote preserves a newer quantity', () => {
  const current = [line(1, 3)];
  const merged = mergeCartQuote(current, [1], [{ ...current[0].book, stock: 7 }]);
  assert.equal(merged[0].quantity, 3);
  assert.equal(merged[0].book.stock, 7);
});

test('delayed quote does not resurrect a removed book', () => {
  const current = [line(1)];
  const merged = mergeCartQuote(current, [1, 2], [current[0].book, line(2).book]);
  assert.deepEqual(merged.map(item => item.book.id), [1]);
});

test('clearing cart during reconciliation stays cleared', () => {
  const merged = mergeCartQuote([], [1], [line(1).book]);
  assert.deepEqual(merged, []);
});

test('remove and re-add during reconciliation preserves the current line and quantity', () => {
  const current = [addCartBook([], line(1, 2, 8).book, 2)[0]];
  const merged = mergeCartQuote(current, [1], [{ ...current[0].book, title: 'Fresh title' }]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].quantity, 2);
  assert.equal(merged[0].book.title, 'Fresh title');
});

test('older stock response cannot overwrite a newer reconciliation', () => {
  const sequence = createCartReconcileSequence();
  const initial = [line(1, 1, 10)];
  const older = sequence.begin();
  const newer = sequence.begin();
  const fresh = sequence.apply(newer, initial, [1], [{ ...initial[0].book, stock: 0 }]);
  assert.equal(fresh.status, 'applied');
  const stale = sequence.apply(older, fresh.cart, [1], [{ ...initial[0].book, stock: 8 }]);
  assert.equal(stale.status, 'stale');
  assert.equal(fresh.cart[0].book.stock, 0);
});

test('newer inactive status wins over an older active response', () => {
  const sequence = createCartReconcileSequence();
  const initial = [line(1)];
  const older = sequence.begin();
  const newer = sequence.begin();
  const fresh = sequence.apply(newer, initial, [1], [{ ...initial[0].book, is_active: false }]);
  const stale = sequence.apply(older, fresh.cart, [1], [{ ...initial[0].book, is_active: true }]);
  assert.equal(stale.status, 'stale');
  assert.equal(fresh.cart[0].book.is_active, false);
});

test('newer price metadata wins over an older response', () => {
  const sequence = createCartReconcileSequence();
  const initial = [line(1)];
  const older = sequence.begin();
  const newer = sequence.begin();
  const fresh = sequence.apply(newer, initial, [1], [{ ...initial[0].book, price: 1800 }]);
  const stale = sequence.apply(older, fresh.cart, [1], [{ ...initial[0].book, price: 1200 }]);
  assert.equal(stale.status, 'stale');
  assert.equal(fresh.cart[0].book.price, 1800);
});

test('two different books added synchronously both remain in cart', () => {
  const a = { ...line(1).book, stock: 5 };
  const b = { ...line(2).book, stock: 5 };
  const afterA = addCartBook([], a);
  const afterB = addCartBook(afterA, b);
  assert.deepEqual(afterB.map(item => item.book.id), [1, 2]);
});

test('adding the same book synchronously combines quantity', () => {
  const a = { ...line(1).book, stock: 5 };
  const afterFirst = addCartBook([], a, 1);
  const afterSecond = addCartBook(afterFirst, a, 2);
  assert.equal(afterSecond.length, 1);
  assert.equal(afterSecond[0].quantity, 3);
});

test('adding a book preserves existing lines and caps quantity at stock', () => {
  const a = { ...line(1).book, stock: 5 };
  const b = { ...line(2).book, stock: 2 };
  const withA = addCartBook([line(1)], a);
  const withBoth = addCartBook(withA, b, 5);
  assert.deepEqual(withBoth.map(item => item.book.id), [1, 2]);
  assert.equal(withBoth[1].quantity, 2);
});

test('cart blocks inactive and unavailable stock while preserving valid stock cases', () => {
  const inactive = cartLineAvailability(line(1, 1, 5, false));
  assert.equal(inactive, 'inactive');
  assert.equal(cartLineAvailabilityLabel(inactive), 'Ngừng bán');
  assert.notEqual(inactive, 'available');
  assert.equal(cartLineAvailability(line(1, 1, 0, true)), 'out-of-stock');
  assert.equal(cartLineAvailability(line(1, 3, 2, true)), 'insufficient-stock');
  assert.equal(cartLineAvailability(line(1, 2, 5, true)), 'available');
});
