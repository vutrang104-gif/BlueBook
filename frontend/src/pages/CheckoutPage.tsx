import { Check, MapPin, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AddressForm } from '../features/addresses/AddressForm';
import { useStore } from '../features/store/StoreContext';
import { api } from '../services/api';
import type { Address, AddressInput } from '../types/app';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const fullAddress = (address: Address | AddressInput) => [address.addressLine, address.ward, address.province].filter(Boolean).join(', ');
type StoredAddressDraft = { value: AddressInput; confirmed: boolean };
type StoredCheckoutIntent = { key: string; cartSignature: string };
const readAddressDraft = (key: string): StoredAddressDraft | null => {
  try { return JSON.parse(sessionStorage.getItem(key) || 'null') as StoredAddressDraft | null; } catch { return null; }
};

export function CheckoutPage() {
  const navigate = useNavigate();
  const { cart, changeCart, user, reconcileCart, cartReconciliation } = useStore();
  const draftKey = `bluebook-checkout-address-${user?.id || 'guest'}`;
  const intentKey = `bluebook-checkout-intent-${user?.id || 'guest'}`;
  const cartSignature = [...cart].sort((a,b) => a.book.id - b.book.id).map(line => `${line.book.id}:${line.quantity}`).join('|');
  const getCheckoutIntent = (): StoredCheckoutIntent => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(intentKey) || 'null') as StoredCheckoutIntent | null;
      if (stored?.key && stored.cartSignature === cartSignature) return stored;
    } catch { /* create a fresh intent below */ }
    const fresh = { key: crypto.randomUUID(), cartSignature };
    sessionStorage.setItem(intentKey, JSON.stringify(fresh));
    return fresh;
  };
  const [restoredDraft] = useState<StoredAddressDraft | null>(() => readAddressDraft(draftKey));
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [formDraft, setFormDraft] = useState<AddressInput | null>(restoredDraft?.value || null);
  const [adding, setAdding] = useState(false);
  const [choosingAddress, setChoosingAddress] = useState(false);
  const [orderNote, setOrderNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { api.addresses().then(data => { setAddresses(data); setSelectedId(data.find(item => item.isDefault)?.id || data[0]?.id || null); setAdding(Boolean(restoredDraft) || data.length === 0); }).catch(reason => setError(reason instanceof Error ? reason.message : 'Không thể tải địa chỉ')).finally(() => setLoading(false)); }, []);
  useEffect(() => { void reconcileCart().catch(reason => setError(reason instanceof Error ? reason.message : 'Không thể làm mới giỏ hàng')); }, []);
  const rememberDraft = (value: AddressInput) => {
    sessionStorage.setItem(draftKey, JSON.stringify({ value, confirmed: false } satisfies StoredAddressDraft));
  };
  const clearDraft = () => {
    sessionStorage.removeItem(draftKey);
    setFormDraft(null);
  };
  const useNewAddress = async (value: AddressInput) => {
    setError('');
    setBusy(true);
    try {
      const saved = await api.createAddress({ ...value, isDefault: true });
      setAddresses(current => [...current.map(address => saved.isDefault ? { ...address, isDefault: false } : address), saved]);
      setSelectedId(saved.id);
      clearDraft();
      setAdding(false);
      setChoosingAddress(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể lưu địa chỉ');
    } finally {
      setBusy(false);
    }
  };
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);
  const total = useMemo(() => cart.reduce((sum, line) => sum + line.book.price * line.quantity, 0), [cart]);
  const hasStockIssue = cartReconciliation !== 'valid' || cart.some(line => line.book.stock < line.quantity || line.book.stock < 1);
  const selected = addresses.find(item => item.id === selectedId) || null;
  const placeOrder = async () => {
    if (!cart.length || !selected || adding || cartReconciliation !== 'valid') return;
    setBusy(true); setError('');
    try {
      const unavailable = await reconcileCart();
      if (unavailable.length) throw new Error('Có sách không còn khả dụng. Vui lòng kiểm tra lại giỏ hàng.');
      const addressId = selected.id;
      const checkoutIntent = getCheckoutIntent();
      await api.checkout({ idempotencyKey: checkoutIntent.key, addressId, note: orderNote.trim(), items: cart.map(line => ({ bookId: line.book.id, quantity: line.quantity })) });
      sessionStorage.removeItem(intentKey); clearDraft(); changeCart([]); navigate('/orders', { state: { ordered: true } });
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể tạo đơn hàng'); } finally { setBusy(false); }
  };
  if (!cart.length) return <main className="customer-page"><section className="empty-page-state wrap"><MapPin/><h1>Chưa có sách để đặt</h1><p>Hãy thêm sách vào giỏ trước khi chọn địa chỉ giao hàng.</p><Link className="primary-button" to="/books">Khám phá tủ sách</Link></section></main>;
  return <main className="customer-page checkout-page"><div className="wrap page-heading"><h1>Thanh toán</h1><p>Kiểm tra sách và thông tin giao hàng.</p></div><div className="wrap checkout-shell"><section className="checkout-composition">
    <div className="checkout-column checkout-shipping-column"><div className="panel-heading"><div><h2>Thông tin giao hàng</h2></div></div>
      {loading ? <div className="notice">Đang tải địa chỉ…</div> : adding || addresses.length === 0 ? <div className="checkout-new-address"><AddressForm initial={formDraft} busy={busy} submitLabel="Lưu địa chỉ" showDefaultOption={false} administrativeMode onChange={rememberDraft} onCancel={addresses.length ? () => { clearDraft(); setAdding(false); } : undefined} onSubmit={useNewAddress}/></div> : <>{selected && <div className="checkout-selected-address"><div><b>{selected.recipientName}</b>{selected.isDefault && <i>Mặc định</i>}</div><span>{selected.phone}</span><p>{fullAddress(selected)}</p></div>}<div className="checkout-address-actions">{addresses.length >= 2 && <button className="text-button" onClick={() => setChoosingAddress(!choosingAddress)}>Chọn địa chỉ khác</button>}<button className="text-button" onClick={() => { clearDraft(); setChoosingAddress(false); setAdding(true); }}><Plus/> Thêm địa chỉ</button></div>{choosingAddress && <div className="checkout-addresses">{addresses.map(address => <button key={address.id} className={selectedId === address.id ? 'selected' : ''} onClick={() => { setSelectedId(address.id); clearDraft(); setChoosingAddress(false); }}><span className="address-radio">{selectedId === address.id && <Check/>}</span><span><b>{address.recipientName}</b><small>{address.phone}</small><p>{fullAddress(address)}</p></span>{address.isDefault && <i>Mặc định</i>}</button>)}</div>}</>}
      <label className="order-note">Ghi chú cho đơn hàng<textarea value={orderNote} onChange={event => setOrderNote(event.target.value)} placeholder="Ví dụ: gọi trước khi giao..."/></label>
    </div>
    <div className="checkout-column checkout-order-column"><div className="panel-heading"><div><h2>Sách trong đơn</h2></div><small>{count} sản phẩm</small></div><div className="checkout-items">{cart.map(line => <div key={line.book.id}><div className="checkout-thumb" style={{ backgroundImage: line.book.image_url ? `url(${line.book.image_url})` : undefined }}>{!line.book.image_url && line.book.title.slice(0, 1)}</div><span><b>{line.book.title}</b><small>{line.book.author}</small></span><small className="checkout-item-quantity">SL {line.quantity}</small><strong>{money.format(line.book.price * line.quantity)}</strong></div>)}</div><div className="checkout-order-footer"><dl><div><dt>{count} sản phẩm</dt><dd>{money.format(total)}</dd></div><div><dt>Giao hàng</dt><dd>Xác nhận sau</dd></div></dl><div className="checkout-total-row"><span>Tổng cộng</span><strong>{money.format(total)}</strong></div>{hasStockIssue && <div className="form-error">Một sản phẩm không còn đủ tồn kho.</div>}{error && <div className="form-error">{error}</div>}<div className="checkout-cta"><button className="primary-button" disabled={busy || loading || hasStockIssue || !selected || adding} onClick={placeOrder}>{busy ? 'Đang đặt đơn...' : `Đặt đơn · ${money.format(total)}`}</button><small>Thanh toán khi nhận hàng.</small></div></div></div>
  </section></div></main>;
}
