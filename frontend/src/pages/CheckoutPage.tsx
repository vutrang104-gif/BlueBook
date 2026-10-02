import { Check, MapPin, Plus, TicketPercent, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AddressForm } from "../features/addresses/AddressForm";
import { VoucherCard } from "../components/VoucherCard";
import { useStore } from "../features/store/StoreContext";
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
const voucherBenefit = (voucher: SavedVoucher) =>
  voucher.discountType === "percentage"
    ? `${voucher.discountValue}%`
    : money.format(voucher.discountValue);
const voucherStatus = (voucher: SavedVoucher) =>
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
const voucherScope = (voucher: SavedVoucher) =>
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
  const navigate = useNavigate();
  const { cart, changeCart, user, reconcileCart, cartReconciliation } =
    useStore();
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
  const [voucherDraft, setVoucherDraft] = useState("");
  const [appliedCode, setAppliedCode] = useState("");
  const [quote, setQuote] = useState<PricingQuote | null>(null);
  const [savedVouchers, setSavedVouchers] = useState<SavedVoucher[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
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
  useEffect(() => {
    if (!cart.length || cartReconciliation !== "valid") return;
    let active = true;
    api
      .quoteOrder({
        items: quoteItems(),
        voucherCode: appliedCode || undefined,
      })
      .then((next) => {
        if (active) setQuote(next);
      })
      .catch((reason) => {
        if (active)
          setError(
            reason instanceof Error ? reason.message : "Không thể cập nhật giá",
          );
      });
    return () => {
      active = false;
    };
  }, [cartSignature, cartReconciliation, appliedCode]);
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
  const applyVoucher = async () => {
    setBusy(true);
    setError("");
    try {
      const next = await api.quoteOrder({
        items: quoteItems(),
        voucherCode: voucherDraft,
      });
      setQuote(next);
      setAppliedCode(next.promotion?.code || "");
      setVoucherDraft(
        next.promotion?.code || voucherDraft.trim().toUpperCase(),
      );
      setPickerOpen(false);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Không thể áp dụng mã khuyến mãi",
      );
    } finally {
      setBusy(false);
    }
  };
  const applySavedVoucher = async (voucher: SavedVoucher) => {
    setBusy(true);
    setError("");
    try {
      const next = await api.quoteOrder({
        items: quoteItems(),
        voucherCode: voucher.code,
      });
      setQuote(next);
      setAppliedCode(voucher.code);
      setVoucherDraft(voucher.code);
      setPickerOpen(false);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Không thể áp dụng mã khuyến mãi",
      );
    } finally {
      setBusy(false);
    }
  };
  const saveAppliedVoucher = async () => {
    if (!appliedCode) return;
    setBusy(true);
    setError("");
    try {
      await api.saveVoucher(appliedCode);
      setSavedVouchers(await api.savedVouchers());
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Không thể lưu voucher",
      );
    } finally {
      setBusy(false);
    }
  };
  const removeVoucher = async () => {
    setBusy(true);
    setError("");
    try {
      setQuote(await api.quoteOrder({ items: quoteItems() }));
      setAppliedCode("");
      setVoucherDraft("");
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Không thể cập nhật giá",
      );
    } finally {
      setBusy(false);
    }
  };
  const hasStockIssue =
    cartReconciliation !== "valid" ||
    cart.some((line) => line.book.stock < line.quantity || line.book.stock < 1);
  const selected = addresses.find((item) => item.id === selectedId) || null;
  const placeOrder = async () => {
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
    setBusy(true);
    setError("");
    try {
      const unavailable = await reconcileCart();
      if (unavailable.length)
        throw new Error(
          "Có sách không còn khả dụng. Vui lòng kiểm tra lại giỏ hàng.",
        );
      const addressId = selected.id;
      const checkoutIntent = getCheckoutIntent();
      const order = await api.checkout({
        idempotencyKey: checkoutIntent.key,
        paymentMethod,
        addressId,
        voucherCode: appliedCode || undefined,
        note: orderNote.trim(),
        items: cart.map((line) => ({
          bookId: line.book.id,
          quantity: line.quantity,
        })),
      });
      sessionStorage.removeItem(intentKey);
      clearDraft();
      changeCart([]);
      if (paymentMethod === "payos" && order.payment?.checkoutUrl) {
        window.location.assign(order.payment.checkoutUrl);
        return;
      }
      navigate("/orders", { state: { ordered: true } });
    } catch (reason) {
      const message =
        reason instanceof Error ? reason.message : "Không thể tạo đơn hàng";
      setError(message);
      if (message.includes("hết lượt")) {
        setQuote(null);
        setAppliedCode("");
      }
    } finally {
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
                <AddressForm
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
                value={orderNote}
                onChange={(event) => setOrderNote(event.target.value)}
                placeholder="Ví dụ: gọi trước khi giao..."
              />
            </label>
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
                  <button onClick={() => setPickerOpen(true)}>
                    {appliedCode ? "Thay đổi" : "Chọn mã"}
                  </button>
                  {appliedCode && (
                    <button onClick={() => void removeVoucher()}>Gỡ mã</button>
                  )}
                </span>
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
              </dl>
              <div className="checkout-total-row">
                <span>Thành tiền</span>
                <strong>{money.format(quote?.finalTotal ?? total)}</strong>
              </div>
              {hasStockIssue && (
                <div className="form-error">
                  Một sản phẩm không còn đủ tồn kho.
                </div>
              )}
              {error && <div className="form-error">{error}</div>}
              <fieldset className="checkout-payment-method">
                <legend>Phương thức thanh toán</legend>
                <label><input type="radio" name="payment" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')}/> Thanh toán khi nhận hàng (COD)</label>
                <label><input type="radio" name="payment" checked={paymentMethod === 'payos'} onChange={() => setPaymentMethod('payos')}/> Thanh toán online qua QR ngân hàng</label>
              </fieldset>
              <div className="checkout-cta">
                <button
                  className="primary-button"
                  disabled={
                    busy ||
                    loading ||
                    hasStockIssue ||
                    !quote
                  }
                  onClick={placeOrder}
                >
                  {busy
                    ? "Đang đặt đơn..."
                    : paymentMethod === "payos"
                      ? `Đặt hàng & thanh toán · ${money.format(quote?.finalTotal ?? total)}`
                      : `Đặt đơn · ${money.format(quote?.finalTotal ?? total)}`}
                </button>
                <small>{paymentMethod === "payos" ? "Bạn sẽ được chuyển tới payOS để thanh toán VietQR." : "Thanh toán khi nhận hàng."}</small>
              </div>
            </div>
          </div>
        </section>
      </div>
      {pickerOpen && (
        <div
          className="modal-backdrop voucher-picker-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPickerOpen(false);
          }}
        >
          <section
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
              <button onClick={() => setPickerOpen(false)} aria-label="Đóng">
                <X />
              </button>
            </header>
            <div className="voucher-picker-body">
              <section>
                <label>NHẬP MÃ</label>
                <div className="voucher-entry">
                  <input
                    value={voucherDraft}
                    onChange={(event) =>
                      setVoucherDraft(event.target.value.toUpperCase())
                    }
                    placeholder="Nhập mã khuyến mãi..."
                  />
                  <button
                    disabled={busy || !voucherDraft.trim()}
                    onClick={() => void applyVoucher()}
                  >
                    Áp dụng
                  </button>
                </div>
                {appliedCode && quote?.promotion && (
                  <div className="picker-save-action">
                    {savedVouchers.some((item) => item.code === appliedCode) ? (
                      <span>
                        <Check />
                        Đã lưu
                      </span>
                    ) : (
                      <button onClick={() => void saveAppliedVoucher()}>
                        Lưu vào ví
                      </button>
                    )}
                  </div>
                )}
              </section>
              <section>
                <label>VOUCHER CỦA BẠN</label>
                <div className="picker-voucher-list">
                  {savedVouchers.length ? (
                    savedVouchers.map((voucher) => (
                      <VoucherCard
                        key={voucher.id}
                        variant="picker"
                        benefit={voucherBenefit(voucher)}
                        code={voucher.code}
                        name={voucher.name}
                        status={voucherStatus(voucher)}
                        tone={voucher.status}
                        selected={appliedCode === voucher.code}
                        unavailable={voucher.status !== "active"}
                        details={
                          <>
                            {voucherScope(voucher)}
                            {voucher.minimumOrderAmount > 0 &&
                              ` · Đơn từ ${money.format(voucher.minimumOrderAmount)}`}
                            {voucher.maximumDiscount &&
                              ` · Tối đa ${money.format(voucher.maximumDiscount)}`}
                          </>
                        }
                        footer={`${voucher.status === "scheduled" ? "Bắt đầu" : "HSD"} ${new Date(voucher.status === "scheduled" ? voucher.startAt : voucher.endAt).toLocaleDateString("vi-VN")}`}
                        action={
                          <button
                            disabled={
                              busy ||
                              voucher.status !== "active" ||
                              appliedCode === voucher.code
                            }
                            onClick={() => void applySavedVoucher(voucher)}
                          >
                            {appliedCode === voucher.code ? (
                              <>
                                <Check />
                                Đang áp dụng
                              </>
                            ) : (
                              "Áp dụng"
                            )}
                          </button>
                        }
                      />
                    ))
                  ) : (
                    <p className="picker-empty">Bạn chưa lưu voucher nào.</p>
                  )}
                </div>
              </section>
              {error && <div className="form-error">{error}</div>}
            </div>
            <footer>
              <button onClick={() => setPickerOpen(false)}>Hủy</button>
            </footer>
          </section>
        </div>
      )}
    </main>
  );
}
