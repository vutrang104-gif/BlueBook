import { Action } from "../../components/Action";
import { Bookmark, History, TicketCheck, TicketX, Trash2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AccountModal } from "./AccountModal";
import { api } from "../../services/api";
import { VoucherCard } from "../../components/VoucherCard";
import { voucherAllowanceLabel } from "../../features/store/voucherAllowance";
import type { SavedVoucher, UsedVoucher } from "../../types/app";
const money = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});
const labels = {
  active: "Đang diễn ra",
  scheduled: "Sắp diễn ra",
  expired: "Đã hết hạn",
  disabled: "Đã tắt",
  exhausted: "Đã hết lượt",
  user_exhausted: "Bạn đã dùng hết lượt",
} as const;
const orderLabels = {
  pending: "Đang chờ",
  approved: "Đã duyệt",
  rejected: "Từ chối",
  completed: "Hoàn tất",
  cancelled: "Đã hủy",
} as const;
const voucherBenefit = (voucher: SavedVoucher) =>
  voucher.discountType === "percentage"
    ? `${voucher.discountValue}%`
    : money.format(voucher.discountValue);
const voucherScope = (voucher: SavedVoucher) =>
  voucher.scope === "order"
    ? "Toàn đơn"
    : voucher.scope === "book"
      ? "Theo sách"
      : "Theo thể loại";
export function VouchersPage() {
  const [details, setDetails] = useState<SavedVoucher | null>(null);
  const [tab, setTab] = useState<"active" | "inactive" | "used">("active"),
    [saved, setSaved] = useState<SavedVoucher[]>([]),
    [used, setUsed] = useState<UsedVoucher[]>([]),
    [code, setCode] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [codeError,setCodeError]=useState('');
  const load = () =>
    Promise.all([api.savedVouchers(), api.usedVouchers()])
      .then(([wallet, history]) => {
        setSaved(wallet);
        setUsed(history);
      })
      .catch((reason) =>
        setError(
          reason instanceof Error ? reason.message : "Không thể tải ví voucher",
        ),
      )
      .finally(() => setLoading(false));
  useEffect(() => {
    void load();
  }, []);
  const save = async () => {
    if(busy)return;if(!code.trim()){setCodeError('Vui lòng nhập mã voucher.');return}
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const existed = saved.some(
        (item) => item.code === code.trim().toUpperCase(),
      );
      await api.saveVoucher(code);
      setMessage(
        existed ? "Voucher đã có trong ví." : "Đã lưu voucher vào ví.",
      );
      setCode('');setCodeError('');
      await load();
    } catch (reason) {
      setCodeError(
        reason instanceof Error ? reason.message : "Không thể lưu voucher",
      );
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id: number) => {
    setBusy(true);
    setError("");
    try {
      await api.removeSavedVoucher(id);
      setSaved((current) => current.filter((item) => item.id !== id));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Không thể bỏ voucher khỏi ví",
      );
    } finally {
      setBusy(false);
    }
  };
  const active = saved.filter(
      (item) => item.status === "active" || item.status === "scheduled",
    ),
    inactive = saved.filter(
      (item) => !["active", "scheduled"].includes(item.status),
    ),
    list = tab === "active" ? active : inactive;
  return (
    <div className="voucher-wallet-page">
      <div className="account-section-heading">
        <div>
          <h2>Ví voucher</h2>
          <p>Lưu và quản lý các ưu đãi của bạn.</p>
        </div>
      </div>
      <div className="wallet-save-row">
        <input data-control="" data-density="comfortable"
          value={code}
          aria-label="Mã voucher"
          disabled={busy} aria-invalid={!!codeError} aria-describedby={codeError?'wallet-code-error':undefined} onChange={event=>{setCode(event.target.value.toUpperCase());setCodeError('')}}
          placeholder="Nhập mã voucher..."
        />
        <Action loading={busy} loadingLabel="Đang lưu…"
          className="primary-button"
          disabled={busy}
          onClick={() => void save()}
        >
          <Bookmark />
          Lưu mã
        </Action>
      </div>
      {codeError&&<div id="wallet-code-error" className="form-error" role="alert">{codeError}</div>}
      {error && <div className="form-error" role="alert">{error}</div>}
      {message && <div className="form-success" role="status">{message}</div>}
      <div className="wallet-tabs" role="group" aria-label="Lọc ví voucher">
        <button
          aria-pressed={tab === "active"} className={tab === "active" ? "active" : ""}
          onClick={() => setTab("active")}
        >
          <TicketCheck />
          Có hiệu lực <b>{active.length}</b>
        </button>
        <button
          aria-pressed={tab === "inactive"} className={tab === "inactive" ? "active" : ""}
          onClick={() => setTab("inactive")}
        >
          <TicketX />
          Hết hiệu lực <b>{inactive.length}</b>
        </button>
        <button
          aria-pressed={tab === "used"} className={tab === "used" ? "active" : ""}
          onClick={() => setTab("used")}
        >
          <History />
          Đã sử dụng <b>{used.length}</b>
        </button>
      </div>
      {loading ? (
        <div className="notice">Đang tải ví voucher…</div>
      ) : tab === "used" ? (
        <div className="wallet-card-grid">
          {used.length ? (
            used.map((item) => (
              <VoucherCard
                key={item.id}
                variant="history"
                benefit={money.format(item.discountAmount)}
                code={item.code}
                name={item.name}
                status={orderLabels[item.orderStatus]}
                tone="used"
                details={
                  <>
                    Đơn #{item.orderId} · Thành tiền{" "}
                    {money.format(item.finalTotal)}
                  </>
                }
                footer={`Đã dùng ${new Date(item.usedAt).toLocaleDateString("vi-VN")}`}
              />
            ))
          ) : (
            <WalletEmpty icon={<History />}>
              Bạn chưa sử dụng voucher nào.
            </WalletEmpty>
          )}
        </div>
      ) : (
        <>
          <div className="wallet-list-heading">
            <h3>Voucher của bạn</h3>
            <p>Chọn ưu đãi phù hợp và dùng ngay khi mua sách.</p>
          </div>
          <div className="wallet-card-grid">
            {list.length ? (
              list.map((item) => (
                <VoucherCard
                  key={item.id}
                  variant="wallet"
                  allowance={voucherAllowanceLabel(item)}
                  benefit={voucherBenefit(item)}
                  code={item.code}
                  name={item.name}
                  status={labels[item.status]}
                  tone={item.status}
                  unavailable={!["active", "scheduled"].includes(item.status)}
                  details={
                    <>
                      {voucherScope(item)}
                      {item.minimumOrderAmount > 0 &&
                        ` · Đơn từ ${money.format(item.minimumOrderAmount)}`}
                      {item.maximumDiscount &&
                        ` · Tối đa ${money.format(item.maximumDiscount)}`}
                    </>
                  }
                  footer={`${item.status === "scheduled" ? "Bắt đầu" : "HSD"} ${new Date(item.status === "scheduled" ? item.startAt : item.endAt).toLocaleDateString("vi-VN")}`}
                  action={
                    <>
                      <Action variant="secondary" density="compact" onClick={() => setDetails(item)}>
                        Điều kiện
                      </Action>
                      {item.status === "active" && (
                        <Link data-action="" data-variant="primary" data-density="compact" className="voucher-use" to="/books">
                          Dùng ngay
                        </Link>
                      )}
                      <Action variant="secondary" density="compact"
                        aria-label={`Bỏ ${item.code} khỏi ví`}
                        disabled={busy}
                        onClick={() => void remove(item.id)}
                      >
                        <Trash2 size={14} />
                      </Action>
                    </>
                  }
                />
              ))
            ) : (
              <WalletEmpty
                icon={tab === "active" ? <TicketCheck /> : <TicketX />}
              >
                {tab === "active"
                  ? "Bạn chưa có voucher nào đang khả dụng."
                  : "Chưa có voucher hết hiệu lực."}
              </WalletEmpty>
            )}
          </div>
        </>
      )}
      {details && (
        <AccountModal
          title={details.name}
          description={details.code}
          width={530}
          onClose={() => setDetails(null)}
          footer={
            <Action className="primary-button" onClick={() => setDetails(null)}>
              Đã hiểu
            </Action>
          }
        >
          <p>
            <b>{voucherBenefit(details)}</b> · {voucherScope(details)}
          </p>
          {details.description && <p>{details.description}</p>}
          <p>Đơn tối thiểu: {money.format(details.minimumOrderAmount)}</p>
          {details.maximumDiscount && (
            <p>Giảm tối đa: {money.format(details.maximumDiscount)}</p>
          )}
          <p>
            Hiệu lực: {new Date(details.startAt).toLocaleDateString("vi-VN")} –{" "}
            {new Date(details.endAt).toLocaleDateString("vi-VN")}
          </p>
          <p>{labels[details.status]}</p>
          <p>Ưu đãi được kiểm tra lại theo giỏ hàng khi thanh toán.</p>
        </AccountModal>
      )}
    </div>
  );
}
function WalletEmpty({
  icon,
  children,
}: {
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="wallet-empty">
      {icon}
      <p>{children}</p>
    </div>
  );
}
