import { Action } from "../components/Action";
import { useToast } from '../components/Toast';
import { ApiError } from '../services/ApiError';
import { createQuoteSequence, currentQuote } from '../features/store/checkoutQuoteState';
import { checkoutVoucherCandidates, createVoucherModalSession, emptyVoucherModal, voucherCodeValidation, voucherModalReducer } from '../features/store/voucherPickerState';
import { voucherAllowanceLabel } from '../features/store/voucherAllowance';
import type { VoucherCandidate } from '../types/app';
import { Check, MapPin, Plus, TicketPercent, X } from "lucide-react";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { createPortal } from 'react-dom';
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AddressForm } from "../features/addresses/AddressForm";
import { VoucherCard } from "../components/VoucherCard";
import { useStore } from "../features/store/StoreContext";
import { cartLineAvailability } from "../features/store/cartState";
import { api } from "../services/api";
import type {
  Address,
  AddressInput,
  PricingQuote,
  SavedVoucher,
} from "../types/app";

const money = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});
const voucherBenefit = (voucher: Pick<SavedVoucher,"discountType"|"discountValue"|"status"|"scope">) =>
  voucher.discountType === "percentage"
    ? `${voucher.discountValue}%`
    : money.format(voucher.discountValue);
const voucherStatus = (voucher: Pick<SavedVoucher,"discountType"|"discountValue"|"status"|"scope">) =>
  voucher.status === "active"
    ? "Đang diễn ra"
    : voucher.status === "scheduled"
      ? "Sắp diễn ra"
      : voucher.status === "expired"
        ? "Đã hết hạn"
        : voucher.status === "exhausted"
          ? "Đã hết lượt"
          : voucher.status === "user_exhausted"
            ? "Bạn đã dùng hết lượt"
            : "Đã tắt";
const voucherScope = (voucher: Pick<SavedVoucher,"discountType"|"discountValue"|"status"|"scope">) =>
  voucher.scope === "order"
    ? "Toàn đơn"
    : voucher.scope === "book"
      ? "Theo sách"
      : "Theo thể loại";
const fullAddress = (address: Address | AddressInput) =>
  [address.addressLine, address.ward, address.province]
    .filter(Boolean)
    .join(", ");
type StoredAddressDraft = { value: AddressInput; confirmed: boolean };
type StoredCheckoutIntent = { key: string; cartSignature: string };
const readAddressDraft = (key: string): StoredAddressDraft | null => {
  try {
    return JSON.parse(
      sessionStorage.getItem(key) || "null",
    ) as StoredAddressDraft | null;
  } catch {
    return null;
  }
};

export function CheckoutPage() {
  const toast=useToast();
  const navigate = useNavigate();
  const { cart: allCart, changeCart, user, reconcileCart, cartReconciliation } =
    useStore();
  const [searchParams] = useSearchParams();
  const selectedIds = searchParams.has('books') ? new Set((searchParams.get('books') || '').split(',').map(Number)) : null;
  const cart = selectedIds ? allCart.filter(line => selectedIds.has(line.book.id)) : allCart;
  const draftKey = `bluebook-checkout-address-${user?.id || "guest"}`;
  const intentKey = `bluebook-checkout-intent-${user?.id || "guest"}`;
  const cartSignature = [...cart]
    .sort((a, b) => a.book.id - b.book.id)
    .map((line) => `${line.book.id}:${line.quantity}`)
    .join("|");
  const getCheckoutIntent = (): StoredCheckoutIntent => {
    try {
      const stored = JSON.parse(
        sessionStorage.getItem(intentKey) || "null",
      ) as StoredCheckoutIntent | null;
      if (stored?.key && stored.cartSignature === cartSignature) return stored;
    } catch {
      /* create a fresh intent below */
    }
    const fresh = { key: crypto.randomUUID(), cartSignature };
    sessionStorage.setItem(intentKey, JSON.stringify(fresh));
    return fresh;
  };
  const [restoredDraft] = useState<StoredAddressDraft | null>(() =>
    readAddressDraft(draftKey),
  );
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [formDraft, setFormDraft] = useState<AddressInput | null>(
    restoredDraft?.value || null,
  );
  const [adding, setAdding] = useState(false);
  const [choosingAddress, setChoosingAddress] = useState(false);
  const [orderNote, setOrderNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [addressError, setAddressError] = useState("");
  const addressSectionRef = useRef<HTMLDivElement>(null);
  const [voucherModal,dispatchVoucher]=useReducer(voucherModalReducer,emptyVoucherModal);
  const {draft:voucherDraft,codeError:voucherError,actionError:pickerActionError,checking:checkingCode}=voucherModal;
  const setVoucherError=(value:string)=>dispatchVoucher({type:'codeError',value});
  const setPickerActionError=(value:string)=>dispatchVoucher({type:'actionError',value});
  const setCheckingCode=(value:boolean)=>dispatchVoucher({type:'checking',value});
  const modalSession=useRef(createVoucherModalSession());
  const [quoteRefresh,setQuoteRefresh]=useState(0);
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') setQuoteRefresh(value => value + 1); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  const [useBluk, setUseBluk] = useState(false);
  const submitting = useRef(false);
  const [appliedCode, setAppliedCode] = useState("");
  const quoteKey=cartSignature+'|'+appliedCode+'|'+cartReconciliation+'|'+useBluk;
  const [quoteState,setQuoteState]=useState<{key:string;value:PricingQuote}|null>(null);
  const quote=currentQuote(quoteState,quoteKey);
  const setQuote=(value:PricingQuote|null)=>setQuoteState(value?{key:quoteKey,value}:null);
  const quoteSequence=useRef(createQuoteSequence());quoteSequence.current.setInput(quoteKey);
  const candidateSequence=useRef(createQuoteSequence());candidateSequence.current.setInput(cartSignature+'|'+cartReconciliation);
  const [candidates,setCandidates]=useState<VoucherCandidate[]>([]),[candidateKey,setCandidateKey]=useState(''),[candidateError,setCandidateError]=useState(''),[candidateLoading,setCandidateLoading]=useState(false),[candidateRefresh,setCandidateRefresh]=useState(0);
  const refreshCandidates=()=>setCandidateRefresh(current=>current+1);
  const candidateInput=cartSignature+'|'+cartReconciliation;
  const pickerCandidates=checkoutVoucherCandidates(candidates);
  useEffect(()=>{setCandidateLoading(true);setCandidateError('');setCandidates([]);if(!cart.length||cartReconciliation!=='valid'){setCandidateLoading(false);return}const request=candidateSequence.current.begin();api.voucherCandidates(quoteItems()).then(next=>{if(request.isCurrent()){setCandidates(next);setCandidateKey(candidateInput)}}).catch(cause=>{if(request.isCurrent())setCandidateError((cause as Error).message)}).finally(()=>{if(request.isCurrent())setCandidateLoading(false)});return()=>candidateSequence.current.invalidate()},[candidateInput,candidateRefresh]);
  const [savedVouchers, setSavedVouchers] = useState<SavedVoucher[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerDialog=useRef<HTMLElement>(null),pickerInput=useRef<HTMLInputElement>(null),pickerTrigger=useRef<HTMLButtonElement>(null);
  const openPicker=()=>{modalSession.current.reset();dispatchVoucher({type:'reset'});setPickerOpen(true);refreshCandidates()};
  const closePicker=()=>{
    modalSession.current.reset();dispatchVoucher({type:'reset'});setPickerOpen(false);
    quoteSequence.current.invalidate();setBusy(false);setQuoteRefresh(current=>current+1);
  };
  useEffect(()=>{
    if(!pickerOpen)return;
    const overflow=document.body.style.overflow;document.body.style.overflow='hidden';
    pickerInput.current?.focus();
    const keyboard=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();closePicker()}
      if(event.key==='Tab'){
        const controls=pickerDialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),[tabindex="0"]');
        if(!controls?.length)return;
        const first=controls[0],last=controls[controls.length-1];
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
      }
    };
    document.addEventListener('keydown',keyboard);
    return()=>{document.body.style.overflow=overflow;document.removeEventListener('keydown',keyboard);pickerTrigger.current?.focus()};
  },[pickerOpen]);
  useEffect(()=>()=>{modalSession.current.reset();quoteSequence.current.invalidate()},[]);
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "payos">("cod");
  useEffect(() => {
    api
      .addresses()
      .then((data) => {
        setAddresses(data);
        setSelectedId(
          data.find((item) => item.isDefault)?.id || data[0]?.id || null,
        );
        setAdding(Boolean(restoredDraft) || data.length === 0);
      })
      .catch((reason) =>
        setError(
          reason instanceof Error ? reason.message : "Không thể tải địa chỉ",
        ),
      )
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    void reconcileCart().catch((reason) =>
      setError(
        reason instanceof Error ? reason.message : "Không thể làm mới giỏ hàng",
      ),
    );
  }, []);
  useEffect(() => {
    api
      .savedVouchers()
      .then(setSavedVouchers)
      .catch((reason) =>
        setError(
          reason instanceof Error
            ? reason.message
            : "Không thể tải voucher đã lưu",
        ),
      );
  }, []);
  useEffect(()=>{
    setQuote(null);setError('');if(!cart.length||cartReconciliation!=='valid')return;
    const request=quoteSequence.current.begin();
    api.quoteOrder({useBluk,items:quoteItems(),voucherCode:appliedCode||undefined}).then(next=>{if(request.isCurrent())setQuote(next)}).catch(cause=>{
      if(!request.isCurrent())return;
      if(appliedCode&&cause instanceof ApiError&&cause.code?.startsWith('PROMOTION_')){setAppliedCode('');dispatchVoucher({type:'clearAppliedDraft',code:appliedCode});setQuote(null);refreshCandidates();toast.error('Voucher đã được gỡ vì không còn phù hợp với đơn hàng hiện tại.');}
      else setError((cause as Error).message);
    });return()=>quoteSequence.current.invalidate();
  },[quoteKey,quoteRefresh]);
  const rememberDraft = (value: AddressInput) => {
    sessionStorage.setItem(
      draftKey,
      JSON.stringify({ value, confirmed: false } satisfies StoredAddressDraft),
    );
  };
  const clearDraft = () => {
    sessionStorage.removeItem(draftKey);
    setFormDraft(null);
  };
  const useNewAddress = async (value: AddressInput) => {
    setError("");
    setBusy(true);
    try {
      const saved = await api.createAddress({ ...value, isDefault: true });
      setAddresses((current) => [
        ...current.map((address) =>
          saved.isDefault ? { ...address, isDefault: false } : address,
        ),
        saved,
      ]);
      setSelectedId(saved.id);
      setAddressError("");
      clearDraft();
      setAdding(false);
      setChoosingAddress(false);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Không thể lưu địa chỉ",
      );
    } finally {
      setBusy(false);
    }
  };
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);
  const total = useMemo(
    () => cart.reduce((sum, line) => sum + line.book.price * line.quantity, 0),
    [cart],
  );
  const quoteItems = () =>
    cart.map((line) => ({ bookId: line.book.id, quantity: line.quantity }));
  const applyCode=async(code:string,fromInput=false)=>{
    if(busy)return;
    const validation=voucherCodeValidation(code);if(validation){if(fromInput)setVoucherError(validation);return}
    setBusy(true);setCheckingCode(fromInput);setPickerActionError('');setQuote(null);const request=quoteSequence.current.begin();
    const inSession=modalSession.current.capture();
    try{const next=await api.quoteOrder({useBluk,items:quoteItems(),voucherCode:code});if(!request.isCurrent()||!inSession())return;const normalized=next.promotion?.code||'';setAppliedCode(normalized);setVoucherError('');setQuoteState({key:cartSignature+'|'+normalized+'|'+cartReconciliation+'|'+useBluk,value:next});closePicker();refreshCandidates();}
    catch(cause){
      if(!request.isCurrent()||!inSession())return;
      if(fromInput)setVoucherError((cause as Error).message);else setPickerActionError((cause as Error).message);refreshCandidates();
      try{const previous=await api.quoteOrder({useBluk,items:quoteItems(),voucherCode:appliedCode||undefined});if(request.isCurrent())setQuote(previous)}
      catch(previousError){if(!request.isCurrent())return;if(appliedCode&&previousError instanceof ApiError&&previousError.code?.startsWith('PROMOTION_')){setAppliedCode('');setQuote(null)}else setError((previousError as Error).message)}
    }finally{if(inSession()){setBusy(false);setCheckingCode(false)}}
  };
  const applyVoucher=()=>applyCode(voucherDraft,true);
  const applySavedVoucher=(voucher:VoucherCandidate)=>{if(voucher.eligible)return applyCode(voucher.code)};
  const saveAppliedVoucher = async () => {
    if (!appliedCode||busy) return;
    setBusy(true);
    setCheckingCode(true);
    setPickerActionError('');
    const inSession=modalSession.current.capture();
    try {
      await api.saveVoucher(appliedCode);
      const wallet=await api.savedVouchers();if(!inSession())return;
      setSavedVouchers(wallet);refreshCandidates();toast.success('Đã lưu voucher vào ví.');
    } catch (reason) {
      if(inSession())setPickerActionError(
        reason instanceof Error ? reason.message : "Không thể lưu voucher",
      );
    } finally {
      if(inSession()){setBusy(false);setCheckingCode(false)}
    }
  };
  const removeVoucher=()=>{if(busy)return;quoteSequence.current.invalidate();setQuote(null);setAppliedCode('');dispatchVoucher({type:'reset'});setError('');refreshCandidates()};
  const hasStockIssue =
    cartReconciliation !== "valid" ||
    cart.some((line) => cartLineAvailability(line) !== "available");
  const selected = addresses.find((item) => item.id === selectedId) || null;
  const placeOrder = async () => {
    if(busy||submitting.current||!quote)return;
    if (!selected || adding) {
      setAddressError("Vui lòng chọn hoặc thêm địa chỉ giao hàng.");
      requestAnimationFrame(() => {
        addressSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        addressSectionRef.current?.focus({ preventScroll: true });
      });
      return;
    }
    if (!cart.length || cartReconciliation !== "valid")
      return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const unavailable = await reconcileCart();
      if (unavailable.some(id => cart.some(line => line.book.id === id)))
        throw new Error(
          "Có sách không còn khả dụng. Vui lòng kiểm tra lại giỏ hàng.",
        );
      const addressId = selected.id;
      const checkoutIntent = getCheckoutIntent();
      const order = await api.checkout({
        idempotencyKey: checkoutIntent.key,
        useBluk,
        paymentMethod,
        addressId,
        voucherCode: appliedCode || undefined,
        note: orderNote.trim(),
        items: cart.map((line) => ({
          bookId: line.book.id,
          quantity: line.quantity,
        })),
      });
      if (order.status === 'cancelled' || order.status === 'rejected') {
        sessionStorage.removeItem(intentKey);
        throw new Error('Đơn thanh toán trước đã hủy và Bluk đã được hoàn. Vui lòng đặt lại đơn.');
      }
      sessionStorage.removeItem(intentKey);
      clearDraft();
      changeCart(allCart.filter(line => !cart.some(ordered => ordered.book.id === line.book.id)));
      if (paymentMethod === "payos" && order.payment?.checkoutUrl) {
        window.location.assign(order.payment.checkoutUrl);
        return;
      }
      navigate(`/order/success?orderId=${order.id}`);
    } catch (reason) {
      const message =
        reason instanceof Error ? reason.message : "Không thể tạo đơn hàng";
      if (reason instanceof ApiError && reason.code?.startsWith('PROMOTION_')) {
        setError('');toast.error(message);
        setQuote(null);
        setAppliedCode("");dispatchVoucher({type:'reset'});refreshCandidates();
      } else setError(message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };
  if (!cart.length)
    return (
      <main className="customer-page">
        <section className="empty-page-state wrap">
          <MapPin />
          <h1>Chưa có sách để đặt</h1>
          <p>Hãy thêm sách vào giỏ trước khi chọn địa chỉ giao hàng.</p>
          <Link className="primary-button" to="/books">
            Khám phá tủ sách
          </Link>
        </section>
      </main>
    );
  return (
    <main className="customer-page checkout-page">
      <nav className="wrap bb-breadcrumb" aria-label="Đường dẫn"><Link to="/">Trang chủ</Link><span>/</span><Link to="/cart">Giỏ hàng</Link><span>/</span><span>Thanh toán</span></nav>
      <div className="wrap page-heading">
        <h1>Thanh toán</h1>
        <p>Kiểm tra sách và thông tin giao hàng.</p>
      </div>
      <div className="wrap checkout-shell">
        <section className="checkout-composition">
          <div
            ref={addressSectionRef}
            tabIndex={-1}
            className={`checkout-column checkout-shipping-column${addressError ? " has-error" : ""}`}
            aria-invalid={Boolean(addressError)}
          >
            <div className="panel-heading">
              <div>
                <h2>Thông tin giao hàng</h2>
              </div>
            </div>
            {loading ? (
              <div className="notice">Đang tải địa chỉ…</div>
            ) : adding || addresses.length === 0 ? (
              <div className="checkout-new-address">
                <AddressForm density="comfortable"
                  initial={formDraft}
                  busy={busy}
                  submitLabel="Lưu địa chỉ"
                  showDefaultOption={false}
                  administrativeMode
                  onChange={rememberDraft}
                  onCancel={
                    addresses.length
                      ? () => {
                          clearDraft();
                          setAdding(false);
                        }
                      : undefined
                  }
                  onSubmit={useNewAddress}
                />
              </div>
            ) : (
              <>
                {selected && (
                  <div className="checkout-selected-address">
                    <div>
                      <b>{selected.recipientName}</b>
                      {selected.isDefault && <i>Mặc định</i>}
                    </div>
                    <span>{selected.phone}</span>
                    <p>{fullAddress(selected)}</p>
                  </div>
                )}
                <div className="checkout-address-actions">
                  {addresses.length >= 2 && (
                    <button
                      className="text-button"
                      onClick={() => setChoosingAddress(!choosingAddress)}
                    >
                      Chọn địa chỉ khác
                    </button>
                  )}
                  <button
                    className="text-button"
                    onClick={() => {
                      clearDraft();
                      setChoosingAddress(false);
                      setAdding(true);
                      setAddressError("");
                    }}
                  >
                    <Plus /> Thêm địa chỉ
                  </button>
                </div>
                {choosingAddress && (
                  <div className="checkout-addresses">
                    {addresses.map((address) => (
                      <button
                        key={address.id}
                        className={selectedId === address.id ? "selected" : ""}
                        onClick={() => {
                          setSelectedId(address.id);
                          setAddressError("");
                          clearDraft();
                          setChoosingAddress(false);
                        }}
                      >
                        <span className="address-radio">
                          {selectedId === address.id && <Check />}
                        </span>
                        <span>
                          <b>{address.recipientName}</b>
                          <small>{address.phone}</small>
                          <p>{fullAddress(address)}</p>
                        </span>
                        {address.isDefault && <i>Mặc định</i>}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
            {addressError && (
              <div className="checkout-address-error" role="alert">
                <span>{addressError}</span>
                {addresses.length === 0 && !adding && (
                  <button type="button" onClick={() => setAdding(true)}>
                    + Thêm địa chỉ mới
                  </button>
                )}
              </div>
            )}
            <label className="order-note">
              Ghi chú cho đơn hàng
              <textarea
                data-control="" data-density="comfortable"
                value={orderNote}
                onChange={(event) => setOrderNote(event.target.value)}
                placeholder="Ví dụ: gọi trước khi giao..."
              />
            </label>
            <fieldset className="checkout-payment-method">
              <legend>Phương thức thanh toán</legend>
              <label><input type="radio" name="payment" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')}/><span>Thanh toán khi nhận hàng (COD)<small>Thanh toán cho đơn vị vận chuyển khi nhận sách.</small></span></label>
              <label><input type="radio" name="payment" checked={paymentMethod === 'payos'} onChange={() => setPaymentMethod('payos')}/><span>Thanh toán online qua QR ngân hàng<small>Chuyển tới payOS để thanh toán bằng VietQR.</small></span></label>
            </fieldset>
          </div>
          <div className="checkout-column checkout-order-column">
            <div className="panel-heading">
              <div>
                <h2>Sách trong đơn</h2>
              </div>
              <small>{count} sản phẩm</small>
            </div>
            <div className="checkout-items">
              {cart.map((line) => (
                <div key={line.book.id}>
                  <div
                    className="checkout-thumb"
                    style={{
                      backgroundImage: line.book.image_url
                        ? `url(${line.book.image_url})`
                        : undefined,
                    }}
                  >
                    {!line.book.image_url && line.book.title.slice(0, 1)}
                  </div>
                  <span>
                    <b>{line.book.title}</b>
                    <small>{line.book.author}</small>
                  </span>
                  <small className="checkout-item-quantity">
                    SL {line.quantity}
                  </small>
                  <strong>
                    {money.format(line.book.price * line.quantity)}
                  </strong>
                </div>
              ))}
            </div>
            <div className="checkout-order-footer">
              <div
                className={`checkout-voucher-main${appliedCode && quote?.promotion ? " is-applied" : ""}`}
              >
                <span>
                  <TicketPercent />
                  <span>
                    <b>Mã giảm giá</b>
                    {appliedCode && quote?.promotion ? (
                      <small>
                        ✓ {appliedCode} · giảm{" "}
                        {money.format(quote.promotionDiscount)}
                      </small>
                    ) : (
                      <small>Chọn từ Ví voucher hoặc nhập mã mới</small>
                    )}
                  </span>
                </span>
                <span>
                  <button ref={pickerTrigger} onClick={openPicker}>
                    {appliedCode ? "Thay đổi" : "Chọn mã"}
                  </button>
                  {appliedCode && (
                    <button onClick={() => void removeVoucher()}>Gỡ mã</button>
                  )}
                </span>
              </div>
              <div className="checkout-bluk-row">
                <img src="/rewards-assets/bluk-coin.png" alt="" width="30" height="30"/>
                <div><b>Sử dụng Bluk</b><small>Số dư: {quote ? quote.blukBalance.toLocaleString('vi-VN') : '…'} Bluk</small>
                  {useBluk && !!quote?.blukUsed && <small className="bluk-applied">Đã áp dụng {quote.blukUsed.toLocaleString('vi-VN')} Bluk</small>}
                </div>
                <button type="button" role="switch" aria-label="Sử dụng Bluk" aria-checked={useBluk}
                  disabled={busy || !quote || (!useBluk && (quote.blukBalance === 0 || quote.amountBeforeBluk === 0))}
                  onClick={() => setUseBluk(value => !value)}><span/></button>
              </div>
              <dl>
                <div>
                  <dt>Tạm tính</dt>
                  <dd>{money.format(quote?.grossSubtotal ?? total)}</dd>
                </div>
                {Boolean(quote?.promotionDiscount) && (
                  <div>
                    <dt>Ưu đãi voucher {quote?.promotion?.code}</dt>
                    <dd>-{money.format(quote!.promotionDiscount)}</dd>
                  </div>
                )}
                {Boolean(quote?.vipDiscount) && (
                  <div>
                    <dt>
                      Ưu đãi hạng thành viên ({quote?.vip?.tierName}{" "}
                      {quote?.vip?.discountPercent}%)
                    </dt>
                    <dd>-{money.format(quote!.vipDiscount)}</dd>
                  </div>
                )}
                {Boolean(quote?.totalDiscount) && (
                  <div>
                    <dt>Tổng giảm</dt>
                    <dd>-{money.format(quote!.totalDiscount)}</dd>
                  </div>
                )}
                <div>
                  <dt>Giao hàng</dt>
                  <dd>Xác nhận sau</dd>
                </div>
                {!!quote?.blukUsed && <div className="checkout-bluk-summary"><dt>Bluk</dt><dd>-{money.format(quote.blukUsed)}</dd></div>}
              </dl>
              <div className="checkout-total-row">
                <span>Thành tiền</span>
                <strong>{money.format(quote?.finalTotal ?? total)}</strong>
              </div>
              {hasStockIssue && (
                <div className="form-error">
                  Một hoặc nhiều sản phẩm không còn khả dụng hoặc không đủ tồn kho. Vui lòng kiểm tra lại giỏ hàng.
                </div>
              )}
              {error && <div className="form-error">{error}</div>}
              <div className="checkout-cta">
                <Action loading={busy} loadingLabel="Đang đặt đơn..."
                  className="primary-button"
                  disabled={
                    busy ||
                    loading ||
                    hasStockIssue ||
                    !quote
                  }
                  onClick={placeOrder}
                >
                  {paymentMethod === "payos"
                      ? `Đặt hàng & thanh toán · ${money.format(quote?.finalTotal ?? total)}`
                      : `Đặt đơn · ${money.format(quote?.finalTotal ?? total)}`}
                </Action>
                <small>{quote?.cashPayable === 0 ? "Đơn hàng không còn tiền cần thanh toán." : paymentMethod === "payos" ? "Bạn sẽ được chuyển tới payOS để thanh toán VietQR." : "Thanh toán khi nhận hàng."}</small>
              </div>
            </div>
          </div>
        </section>
      </div>
      {pickerOpen && createPortal(
        <div
          className="modal-backdrop voucher-picker-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closePicker();
          }}
        >
          <section
            ref={pickerDialog}
            className="voucher-picker"
            role="dialog"
            aria-modal="true"
            aria-label="Chọn mã giảm giá"
          >
            <header>
              <div>
                <span>VOUCHER BLUEBOOK</span>
                <h2>Chọn mã giảm giá</h2>
              </div>
              <button onClick={closePicker} aria-label="Đóng">
                <X />
              </button>
            </header>
              <section className="voucher-picker-code">
                <label htmlFor="checkout-voucher-code">NHẬP MÃ</label>
                <form className="voucher-entry" onSubmit={event=>{event.preventDefault();void applyVoucher()}}>
                  <input
                    id="checkout-voucher-code"
                    ref={pickerInput}
                    disabled={busy}
                    aria-invalid={!!voucherError}
                    aria-describedby={voucherError?'checkout-voucher-error':undefined}
                    value={voucherDraft}
                    onChange={event=>dispatchVoucher({type:'edit',value:event.target.value.toUpperCase()})}
                    placeholder="Nhập mã khuyến mãi..."
                  />
                  <button
                    type="submit"
                    disabled={busy}
                  >
                    Áp dụng
                  </button>
                </form>
                {checkingCode&&<p className="voucher-entry-loading" role="status">Đang kiểm tra voucher…</p>}
                {voucherError&&<p id="checkout-voucher-error" className="voucher-entry-error" role="alert">{voucherError}</p>}
                {appliedCode && quote?.promotion && (
                  <div className="picker-save-action">
                    {savedVouchers.some((item) => item.code === appliedCode) ? (
                      <span>
                        <Check />
                        Đã lưu
                      </span>
                    ) : (
                      <button disabled={busy} onClick={() => void saveAppliedVoucher()}>
                        Lưu {appliedCode} vào ví
                      </button>
                    )}
                  </div>
                )}
                {pickerActionError && <div className="form-error" role="alert">{pickerActionError}</div>}
              </section>
            <div className="voucher-picker-body">
              <section>
                <label>VOUCHER CỦA BẠN</label>
                <div className="picker-voucher-list">
                  {candidateLoading?<p>Đang kiểm tra voucher…</p>:candidateError?<div className="form-error" role="alert">{candidateError}</div>:candidateKey!==candidateInput?<p>Đang kiểm tra voucher…</p>:!pickerCandidates.length?<p className="picker-empty">Chưa có voucher còn hiệu lực trong ví.</p>:[true,false].map(eligible=>{
                    const group=pickerCandidates.filter(voucher=>voucher.eligible===eligible);return group.length>0&&<div key={String(eligible)}><h3 className="voucher-group-heading">{eligible?'Voucher khả dụng':'Voucher chưa đủ điều kiện'}</h3>{group.map(voucher=><div key={voucher.promotionId}><VoucherCard variant="picker" allowance={voucherAllowanceLabel(voucher)} benefit={voucherBenefit(voucher)} code={voucher.code} name={voucher.name} status={voucherStatus(voucher)} tone={voucher.status} selected={appliedCode===voucher.code} unavailable={!voucher.eligible} details={<>{voucherScope(voucher)}{voucher.minimumOrderAmount>0&&` · Đơn từ ${money.format(voucher.minimumOrderAmount)}`}{voucher.eligible&&<p>Đơn này tiết kiệm {money.format(voucher.estimatedSavings)}</p>}</>} footer={`HSD ${new Date(voucher.endAt).toLocaleDateString('vi-VN')}`} action={<button disabled={busy||!voucher.eligible||appliedCode===voucher.code} onClick={()=>void applySavedVoucher(voucher)}>{appliedCode===voucher.code?'Đang áp dụng':'Áp dụng'}</button>}/>{!voucher.eligible&&<p className="voucher-ineligible-reason">{voucher.reasonMessage}</p>}</div>)}</div>
                  })}
                </div>
              </section>
            </div>
            <footer>
              <button onClick={closePicker}>Hủy</button>
            </footer>
          </section>
        </div>,document.body
      )}
    </main>
  );
}
