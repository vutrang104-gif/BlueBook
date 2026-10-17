const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');

// Execute the existing components and their effects without a browser.
// Deferred API responses let the tests reproduce navigation/auth races.
let activeHarness;
const hooks = {
  ...React,
  useState(initial) {
    const harness = activeHarness, index = harness.cursor++;
    if (!harness.slots[index]) {
      const slot = { value: typeof initial === 'function' ? initial() : initial };
      slot.set = value => { slot.value = typeof value === 'function' ? value(slot.value) : value; };
      harness.slots[index] = slot;
    }
    const slot = harness.slots[index];
    return [slot.value, slot.set];
  },
  useRef(initial) {
    const harness = activeHarness, index = harness.cursor++;
    return harness.slots[index] || (harness.slots[index] = { current: initial });
  },
  useEffect(callback, deps) {
    const harness = activeHarness, index = harness.cursor++, old = harness.slots[index];
    if (!old || !deps || deps.some((value, i) => !Object.is(value, old.deps[i]))) {
      const slot = { deps, cleanup: old?.cleanup };
      harness.slots[index] = slot;
      harness.effects.push(() => { slot.cleanup?.(); slot.cleanup = callback(); });
    }
  },
  useMemo(callback, deps) {
    const harness = activeHarness, index = harness.cursor++, old = harness.slots[index];
    if (!old || deps.some((value, i) => !Object.is(value, old.deps[i]))) harness.slots[index] = { deps, value: callback() };
    return harness.slots[index].value;
  },
  useCallback(callback, deps) { return hooks.useMemo(() => callback, deps); },
};
function mount(component, initialProps) {
  const harness = {
    slots: [], effects: [], cursor: 0, props: initialProps,
    render(props = this.props, effects = true) {
      this.props = props; this.cursor = 0; activeHarness = this;
      let tree;
      try { tree = component(props); } finally { activeHarness = undefined; }
      if (effects) this.effects.splice(0).forEach(effect => effect());
      return tree;
    },
    dispose() { this.slots.forEach(slot => slot?.cleanup?.()); },
  };
  return harness;
}
function all(node, predicate, found = []) {
  React.Children.forEach(node, child => {
    if (!React.isValidElement(child)) return;
    if (predicate(child)) found.push(child);
    all(child.props.children, predicate, found);
  });
  return found;
}
const textContent = node => {
  let text = '';
  React.Children.forEach(node, child => { text += React.isValidElement(child) ? textContent(child.props.children) : child ?? ''; });
  return text;
};
const button = (tree, label) => all(tree, child => child.type === 'button' && (textContent(child.props.children) === label || child.props['aria-label'] === label))[0];
const classNode = (tree, name) => all(tree, child => child.props.className?.split(' ').includes(name))[0];
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
const settle = () => new Promise(resolve => setImmediate(resolve));
const customer = { id: 7, name: 'Reader', role: 'customer' };
const book = id => ({ id, title: `Real book ${id}`, author: `Author ${id}`, category: 'Category', images: [`/covers/${id}.jpg`], price: 123000, stock: 2, description: `Real description ${id}`, average_rating: 4.2, review_count: 8 });
let routeId = '1', navigation = [], store, requests, writes;
function reset() {
  routeId = '1'; navigation = []; writes = [];
  store = { user: customer, setLoginOpen() {}, addToCart() {} };
  requests = { book: [], related: [], reviews: [], state: [] };
}
const queue = (kind, id) => {
  const request = { id, ...deferred() };
  requests[kind].push(request);
  return request.promise;
};
const api = {
  bookReviews: id => queue('reviews', id),
  reviewState: id => queue('state', id),
  trackBookEvent: () => Promise.resolve(),
  updateReview: async (id, rating, comment) => {
    writes.push({ kind: 'update', id, rating, comment });
    return { id, rating, comment, canEdit: false, editCount: 1 };
  },
  createReview: async () => { writes.push({ kind: 'create' }); },
  deleteReview: async () => { writes.push({ kind: 'delete' }); },
};
const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file).exports;
  const compiled = new Module(file, module);
  compiled.filename = file; compiled.paths = Module._nodeModulePaths(path.dirname(file));
  cache.set(file, compiled);
  compiled.require = name => {
    if (name === 'react') return hooks;
    if (name === 'react-router-dom') return {
      ...require(name), useParams: () => ({ id: routeId }),
      useNavigate: () => url => navigation.push(url),
    };
    if (name.endsWith('/StoreContext')) return { useStore: () => store };
    if (name.endsWith('/Toast')) return { useToast: () => ({ success() {} }) };
    if (name.endsWith('/services/api')) return { api };
    if (name.endsWith('/services/books')) return { fetchBook: id => queue('book', id), fetchRelatedBooks: id => queue('related', id) };
    if (name.startsWith('.')) {
      const target = path.resolve(path.dirname(file), name);
      for (const extension of ['.tsx', '.ts']) if (fs.existsSync(target + extension)) return load(target + extension);
    }
    return require(name);
  };
  compiled._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2020 },
  }).outputText, file);
  return compiled.exports;
}
const { BookDetail } = load(path.join(__dirname, '../src/components/BookDetail.tsx'));
const { BookDetailPage } = load(path.join(__dirname, '../src/pages/BookDetailPage.tsx'));
const { BookReviews } = load(path.join(__dirname, '../src/components/Reviews.tsx'));
const { BookCard } = load(path.join(__dirname, '../src/components/books/BookCard.tsx'));
test('related and recommendation cards disable quick-add using server release availability', () => {
  reset();
  for (const source of ['related', 'recommendation']) {
    const tree = BookCard({ book: { ...book(33), recommendation_reason: source,
      release_status: 'scheduled', release_at: '2099-01-01T00:00:00Z', is_upcoming: true, is_purchasable: false } });
    const buttons = all(tree, node => node.type === 'button' && node.props.className === 'add-cart');
    assert.equal(buttons.length, 1);
    assert.equal(buttons[0].props.disabled, true);
  }
});
const config = (value, overrides = {}) => ({ book: value, user: customer, related: [], onAdd() {}, onLogin() {}, onBack() {}, onCategory() {}, ...overrides });

test('book detail uses dynamic cover/content and bounded quantity for both real purchase callbacks', () => {
  reset();
  const value = { ...book(41), images: ['/real/front.jpg', '/real/back.jpg'] }, calls = [];
  const harness = mount(BookDetail, config(value, { onAdd: (...args) => calls.push(args) }));
  let tree = harness.render(undefined, false);
  assert.equal(all(tree, child => child.type === 'h1')[0].props.children, value.title);
  assert.equal(classNode(tree, 'gallery-image-slide').props.src, '/real/front.jpg');
  assert.equal(textContent(all(tree, child => child.props.id === 'book-description')[0].props.children), value.description);
  button(tree, 'Xem ảnh 2').props.onClick(); tree = harness.render(undefined, false);
  assert.equal(classNode(tree, 'gallery-image-slide').props.src, '/real/back.jpg');
  button(tree, 'Tăng số lượng').props.onClick(); tree = harness.render(undefined, false);
  assert.equal(button(tree, 'Tăng số lượng').props.disabled, true);
  button(tree, 'Tăng số lượng').props.onClick(); tree = harness.render(undefined, false);
  button(tree, 'Thêm vào giỏ').props.onClick(); button(tree, 'Mua ngay').props.onClick();
  assert.deepEqual(calls, [[value, 2, false], [value, 2, true]]);
  assert.equal(button(tree, 'Xem thêm'), undefined);
});

test('a single uploaded cover has no gallery strip or duplicate thumbnail; multiple images stay selectable', () => {
  reset();
  const tree = mount(BookDetail, config(book(1))).render(undefined, false);
  assert.equal(classNode(tree, 'gallery-image-slide').props.src, '/covers/1.jpg');
  assert.equal(classNode(tree, 'detail-gallery-label'), undefined);
  assert.equal(classNode(tree, 'detail-thumbnails'), undefined);
  assert.equal(button(tree, 'Ảnh tiếp theo'), undefined);
});

test('description preserves paragraphs and Vietnamese text, and hides empty/ellipsis-only sections', () => {
  reset();
  const description = '  Giới thiệu cuốn sách.\r\n\r\nNội dung dành cho độc giả.\nDòng tiếp theo.  ';
  const tree = mount(BookDetail, config({ ...book(1), description })).render(undefined, false);
  const content = all(tree, child => child.props.id === 'book-description')[0];
  const paragraphs = all(content, child => child.type === 'p').map(child => child.props.children);
  assert.deepEqual(paragraphs, ['Giới thiệu cuốn sách.', 'Nội dung dành cho độc giả.\nDòng tiếp theo.']);
  assert.equal(button(tree, 'Xem thêm'), undefined);
  for (const description of [null, undefined, '', '  ', '...', ' …\n... ']) {
    const tree = mount(BookDetail, config({ ...book(1), description })).render(undefined, false);
    assert.equal(classNode(tree, 'detail-description-card'), undefined);
    assert.equal(all(tree, child => child.props.id === 'book-description').length, 0);
    assert.equal(button(tree, 'Xem thêm'), undefined);
    assert.doesNotMatch(textContent(tree), /Thông tin mô tả đang được cập nhật/);
  }
  const safe = mount(BookDetail, config({ ...book(1), description: '<script>alert(1)</script>\nMột đoạn kết…' })).render(undefined, false);
  const safeContent = all(safe, child => child.props.id === 'book-description')[0];
  assert.equal(all(safeContent, child => child.type === 'script').length, 0);
  assert.match(textContent(safeContent), /Một đoạn kết…/);
});

test('introduction stays inside the right hero card after purchase controls without a separate card or trust strip', () => {
  reset();
  for (const description of ['Một dòng giới thiệu.', 'Nội dung sách. '.repeat(100)]) {
    const tree = mount(BookDetail, config({ ...book(1), description })).render(undefined, false);
    const hero = classNode(tree, 'detail-layout');
    const rightCard = classNode(hero, 'detail-content');
    assert.equal(all(rightCard, child => child.props.id === 'book-description').length, 1);
    assert.equal(classNode(classNode(hero, 'detail-gallery'), 'detail-description-card'), undefined);
    assert.equal(classNode(tree, 'detail-reassurance'), undefined);
    const sections = React.Children.toArray(tree.props.children.props.children);
    assert.equal(sections.some(child => child.props.className?.split(' ').includes('detail-description-card')), false);
    const rightSections = React.Children.toArray(rightCard.props.children);
    const indexOfSection = name => rightSections.findIndex(child => child.props.className?.split(' ').includes(name));
    assert.ok(indexOfSection('detail-purchase-card') < indexOfSection('detail-description-card'));
    assert.equal(textContent(all(rightCard, child => child.props.id === 'book-description')[0]), description.trim());
    assert.equal(button(hero, 'Thêm vào giỏ').props.disabled, false);
    assert.equal(button(hero, 'Mua ngay').props.disabled, false);
  }
});

test('only overflowing descriptions can expand; resizing a short description removes the toggle', () => {
  reset();
  const previousObserver = global.ResizeObserver;
  const observers = [];
  global.ResizeObserver = class {
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe() {}
    disconnect() { this.disconnected = true; }
  };
  const harness = mount(BookDetail, config(book(1)));
  try {
    let tree = harness.render(undefined, false);
    const element = { scrollHeight: 250, clientHeight: 143 };
    all(tree, child => child.props.id === 'book-description')[0].ref.current = element;
    harness.render(); tree = harness.render();
    assert.equal(button(classNode(tree, 'detail-description-card'), 'Xem thêm').props['aria-expanded'], false);
    button(tree, 'Xem thêm').props.onClick(); tree = harness.render();
    assert.equal(button(classNode(tree, 'detail-description-card'), 'Thu gọn').props['aria-expanded'], true);
    assert.equal(button(tree, 'Thu gọn').props['aria-controls'], 'book-description');
    button(tree, 'Thu gọn').props.onClick(); harness.render();
    element.scrollHeight = element.clientHeight;
    observers.at(-1).callback(); tree = harness.render();
    assert.equal(button(tree, 'Xem thêm'), undefined);
    assert.equal(textContent(all(tree, child => child.props.id === 'book-description')[0]), book(1).description);
  } finally {
    harness.dispose();
    assert.ok(observers.every(observer => observer.disconnected));
    if (previousObserver) global.ResizeObserver = previousObserver;
    else delete global.ResizeObserver;
  }
});

test('desktop expansion preserves the measured collapsed gallery height until collapse; stacked layouts stay natural', () => {
  reset();
  const previousWindow = global.window;
  let desktop = true, measurements = 0, collapsedHeight = 632;
  global.window = { matchMedia: () => ({ matches: desktop }) };
  const harness = mount(BookDetail, config(book(1)));
  try {
    let tree = harness.render(undefined, false);
    classNode(tree, 'detail-gallery').ref.current = { getBoundingClientRect: () => {
      measurements++;
      return { height: collapsedHeight };
    } };
    all(tree, child => child.props.id === 'book-description')[0].ref.current = { scrollHeight: 300, clientHeight: 95 };
    harness.render(); tree = harness.render();
    assert.equal(classNode(tree, 'detail-layout').props.style, undefined);
    button(tree, 'Xem thêm').props.onClick(); tree = harness.render();
    assert.ok(classNode(tree, 'detail-layout').props.className.includes('is-description-expanded'));
    assert.equal(classNode(tree, 'detail-layout').props.style['--detail-gallery-base-height'], '632px');
    assert.equal(measurements, 1);
    collapsedHeight = 1100; // Expanded sibling must not update the frozen base.
    tree = harness.render();
    assert.equal(classNode(tree, 'detail-layout').props.style['--detail-gallery-base-height'], '632px');
    assert.equal(measurements, 1);
    assert.equal(classNode(tree, 'gallery-image-slide').props.src, book(1).images[0]);
    button(tree, 'Thu gọn').props.onClick(); tree = harness.render();
    assert.equal(classNode(tree, 'detail-layout').props.style, undefined);
    assert.equal(classNode(tree, 'detail-layout').props.className, 'detail-layout');
    assert.ok(button(tree, 'Xem thêm'));
    collapsedHeight = 647;
    button(tree, 'Xem thêm').props.onClick(); tree = harness.render();
    assert.equal(classNode(tree, 'detail-layout').props.style['--detail-gallery-base-height'], '647px');
    button(tree, 'Thu gọn').props.onClick(); tree = harness.render();
    desktop = false;
    const beforeMobile = measurements;
    button(tree, 'Xem thêm').props.onClick(); tree = harness.render();
    assert.equal(classNode(tree, 'detail-layout').props.style, undefined);
    assert.equal(measurements, beforeMobile);
    assert.ok(button(tree, 'Thu gọn'));
  } finally {
    harness.dispose();
    if (previousWindow === undefined) delete global.window;
    else global.window = previousWindow;
  }
});

test('guest actions retain login and unavailable books/admin cannot add to cart', () => {
  reset(); let logins = 0, adds = 0;
  const overrides = { onLogin: () => logins++, onAdd: () => adds++ };
  const guest = mount(BookDetail, config(book(1), { ...overrides, user: null })).render(undefined, false);
  button(guest, 'Thêm vào giỏ').props.onClick(); button(guest, 'Mua ngay').props.onClick();
  assert.equal(logins, 2); assert.equal(adds, 0);
  for (const value of [{ ...book(1), stock: 0 }, { ...book(1), is_active: false }]) {
    const tree = mount(BookDetail, config(value, overrides)).render(undefined, false);
    for (const label of ['Thêm vào giỏ', 'Mua ngay']) {
      assert.equal(button(tree, label).props.disabled, true);
      button(tree, label).props.onClick();
    }
  }
  assert.equal(adds, 0);
  const admin = mount(BookDetail, config(book(1), { ...overrides, user: { ...customer, role: 'admin' } })).render(undefined, false);
  assert.equal(button(admin, 'Mua ngay'), undefined);
});

test('related card has an independent native detail link and cart button', () => {
  reset(); let additions = 0;
  store.addToCart = () => additions++;
  const tree = BookCard({ book: book(33) });
  assert.equal(tree.props.onClick, undefined);
  assert.equal(tree.props.onKeyDown, undefined);
  const link = classNode(tree, 'book-detail-link');
  assert.equal(link.props.to, '/books/33');
  const add = all(tree, child => child.type === 'button')[0];
  add.props.onClick();
  assert.equal(additions, 1); assert.equal(navigation.length, 0);
  assert.equal(add.props.onKeyDown, undefined);
  assert.equal(add.props.disabled, false);
});

test('route change immediately clears displayed book and rejects late book/related responses', async () => {
  reset();
  const harness = mount(BookDetailPage, {});
  harness.render();
  requests.book[0].resolve(book(1)); await settle();
  assert.equal(harness.render().props.book.id, 1);
  routeId = '2';
  assert.equal(harness.render().type, 'main');
  requests.book[1].resolve(book(2)); requests.related[1].resolve([book(22)]); await settle();
  let tree = harness.render();
  assert.equal(tree.props.book.id, 2); assert.deepEqual(tree.props.related.map(item => item.id), [22]);
  requests.related[0].resolve([book(11)]); await settle();
  tree = harness.render();
  assert.equal(tree.props.book.id, 2); assert.deepEqual(tree.props.related.map(item => item.id), [22]);
  routeId = '3'; harness.render(); routeId = '4'; harness.render();
  requests.book[3].resolve(book(4)); requests.related[3].resolve([book(44)]); await settle();
  requests.book[2].reject(new Error('Old book unavailable')); requests.related[2].reject(new Error('Old recommendations')); await settle();
  tree = harness.render();
  assert.equal(tree.props.book.id, 4); assert.deepEqual(tree.props.related.map(item => item.id), [44]);
  harness.dispose();
});

test('reviews reject late responses after book/auth changes and publish current public summary', async () => {
  reset(); const summaries = [];
  const harness = mount(BookReviews, { bookId: 1, user: customer, presentation: 'detail', onSummary: (...values) => summaries.push(values) });
  harness.render(); harness.render({ ...harness.props, bookId: 2 });
  requests.reviews[1].resolve({ items: [], count: 0, average: 0, page: 1, limit: 10 });
  requests.state[1].resolve({ eligible: false, review: null }); await settle(); harness.render();
  requests.reviews[0].resolve({ items: [{ id: 91, comment: 'Old review', rating: 5 }], count: 1, average: 5 });
  requests.state[0].resolve({ eligible: true, review: { id: 91, canEdit: true } }); await settle();
  let tree = harness.render();
  assert.doesNotMatch(textContent(tree), /Old review|Đánh giá của bạn/);
  assert.deepEqual(summaries.at(-1), [0, 0]);
  harness.render({ ...harness.props, user: null });
  requests.reviews[2].resolve({ items: [], count: 0, average: 0, page: 1, limit: 10 }); await settle();
  tree = harness.render(); assert.equal(button(tree, 'Viết đánh giá'), undefined);
  harness.dispose();
});

test('own review is shown once and editing uses the approved one-edit API without delete/recreate', async () => {
  reset();
  const own = { id: 77, rating: 4, comment: 'My real review', userName: 'Reader', canEdit: true, editCount: 0, createdAt: '2026-10-06' };
  const harness = mount(BookReviews, { bookId: 1, user: customer, presentation: 'detail' });
  harness.render();
  requests.reviews[0].resolve({ items: [own], count: 1, average: 4, page: 1, limit: 10 });
  requests.state[0].resolve({ eligible: true, review: own }); await settle();
  let tree = harness.render();
  assert.equal(textContent(tree).split('My real review').length - 1, 1);
  button(tree, 'Sửa đánh giá').props.onClick(); tree = harness.render();
  const editorNode = all(tree, child => child.type?.name === 'Editor')[0];
  const editor = mount(editorNode.type, editorNode.props);
  button(editor.render(), 'Lưu thay đổi').props.onClick(); await settle();
  tree = harness.render();
  assert.deepEqual(writes, [{ kind: 'update', id: 77, rating: 4, comment: 'My real review' }]);
  assert.equal(button(tree, 'Sửa đánh giá'), undefined);
  assert.equal(button(tree, 'Viết đánh giá'), undefined);
  assert.match(textContent(tree), /Đã đánh giá/); assert.doesNotMatch(textContent(tree), /Đã khóa/);
  harness.dispose(); editor.dispose();
});

test('a moderated own review remains private and prevents a new review while public cards use API results', async () => {
  reset();
  const harness = mount(BookReviews, { bookId: 1, user: customer, presentation: 'detail' });
  harness.render();
  requests.reviews[0].resolve({ items: [{ id: 88, rating: 5, comment: 'Visible review', userName: 'Other reader', createdAt: '2026-10-06' }], count: 1, average: 5, page: 1, limit: 10 });
  requests.state[0].resolve({ eligible: true, review: { id: 77, rating: 4, comment: 'Moderated own review', canEdit: false } }); await settle();
  const tree = harness.render();
  assert.match(textContent(classNode(tree, 'review-list')), /Visible review/);
  assert.doesNotMatch(textContent(classNode(tree, 'review-list')), /Moderated own review/);
  assert.match(textContent(classNode(tree, 'own-review')), /Moderated own review/);
  assert.equal(button(tree, 'Viết đánh giá'), undefined); assert.equal(button(tree, 'Sửa đánh giá'), undefined);
  harness.dispose();
});

test('review pagination keeps pending private eligibility and ignores an older public page', async () => {
  reset();
  const harness = mount(BookReviews, { bookId: 1, user: customer, presentation: 'detail' });
  harness.render();
  const entries = Array.from({ length: 4 }, (_, i) => ({ id: i + 1, rating: 5, comment: 'Page one', createdAt: '2026-10-06' }));
  requests.reviews[0].resolve({ items: entries, count: 24, average: 5, page: 1, limit: 10 }); await settle();
  let tree = harness.render();
  button(tree, 'Xem thêm đánh giá').props.onClick(); tree = harness.render();
  button(tree, 'Trang sau').props.onClick(); tree = harness.render();
  button(tree, 'Trang sau').props.onClick();
  requests.reviews[2].resolve({ items: [{ ...entries[0], comment: 'Current page' }], count: 24, average: 5, page: 3, limit: 10 }); await settle();
  requests.reviews[1].resolve({ items: [{ ...entries[0], comment: 'Outdated page' }], count: 24, average: 5, page: 2, limit: 10 });
  requests.state[0].resolve({ eligible: true, review: null }); await settle();
  tree = harness.render();
  assert.match(textContent(tree), /Current page/); assert.doesNotMatch(textContent(tree), /Outdated page/);
  assert.ok(button(tree, 'Viết đánh giá'));
  harness.dispose();
});
