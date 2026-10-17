import { Action } from "../../components/Action";
import { requestTone } from "./orderPresentation";
import { ArrowDownToLine, ChevronDown, Landmark, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AccountModal } from "./AccountModal";
import { api } from "../../services/api";
import type { BankAccount, RefundWallet } from "../../types/app";
import { BankLogo, findBank, supportedBanks } from "../../components/BankLogo";

const money = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});
const dateTime = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
});
const statusLabel: Record<string, string> = {
  pending: "Đang xử lý",
  completed: "Hoàn thành",
  rejected: "Bị từ chối",
};

export function RefundsPage() {
  const [wallet, setWallet] = useState<RefundWallet | null>(null);
  const [banks, setBanks] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deletingBank, setDeletingBank] = useState<BankAccount | null>(null);
  const [dialog, setDialog] = useState<"bank" | "withdraw" | null>(null);
  const [amount, setAmount] = useState(0);
  const [bankId, setBankId] = useState(0);
  const [form, setForm] = useState({
    bankCode: "",
    bankName: "",
    accountNumber: "",
    accountHolderName: "",
  });
  const [bankMenuOpen, setBankMenuOpen] = useState(false);
  const [bankErrors, setBankErrors] = useState({
    bank: "",
    accountNumber: "",
    accountHolderName: "",
  });

  const load = async () => {
    setError("");
    try {
      const [nextWallet, nextBanks] = await Promise.all([
        api.refundWallet(),
        api.bankAccounts(),
      ]);
      setWallet(nextWallet);
      setBanks(nextBanks);
      setBankId(
        (current) =>
          current ||
          nextBanks.find((item) => item.is_default)?.id ||
          nextBanks[0]?.id ||
          0,
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Không thể tải số dư hoàn tiền.",
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const refundHistory = useMemo(
    () =>
      wallet?.transactions.filter(
        (item) => item.type === "ORDER_REFUND_CREDIT",
      ) || [],
    [wallet],
  );
  const openWithdraw = () => {
    setError("");
    setBankId(banks.find((item) => item.is_default)?.id || banks[0]?.id || 0);
    setDialog("withdraw");
  };
  const addBank = async (event: React.FormEvent) => {
    event.preventDefault();
    const errors = {
      bank: form.bankCode ? "" : "Vui lòng chọn ngân hàng.",
      accountNumber: form.accountNumber.trim()
        ? ""
        : "Vui lòng nhập số tài khoản.",
      accountHolderName: form.accountHolderName.trim()
        ? ""
        : "Vui lòng nhập tên chủ tài khoản.",
    };
    setBankErrors(errors);
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    setError("");
    try {
      await api.addBankAccount({ ...form, isDefault: banks.length === 0 });
      setForm({
        bankCode: "",
        bankName: "",
        accountNumber: "",
        accountHolderName: "",
      });
      setBankErrors({ bank: "", accountNumber: "", accountHolderName: "" });
      setDialog(null);
      await load();
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const withdraw = async (event: React.FormEvent) => {
    event.preventDefault();
    if (
      !wallet ||
      amount <= 0 ||
      amount > wallet.available_balance ||
      !bankId
    ) {
      setError("Kiểm tra số tiền và tài khoản nhận tiền.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.withdraw(amount, bankId);
      setAmount(0);
      setDialog(null);
      await load();
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const bankAction = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await action();
      await load();
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (loading)
    return (
      <div className="account-section refund-page">
        <div className="refund-loading">Đang tải số dư hoàn tiền…</div>
      </div>
    );
  return (
    <div className="account-section refund-page">
      <header className="refund-page-header">
        <span className="eyebrow">HOÀN TIỀN & RÚT TIỀN</span>
        <h1>Hoàn tiền</h1>
        <p>
          Theo dõi tiền hoàn từ đơn hàng và yêu cầu chuyển về tài khoản ngân
          hàng.
        </p>
      </header>
      {error && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}
      <section className="refund-balance-hero">
          <div className="refund-art" aria-hidden="true">
            <img className="refund-circle-one" src="/account-assets/imgDecorCircle1.svg" alt="" />
            <img className="refund-circle-two" src="/account-assets/imgDecorCircle2.svg" alt="" />
            <img className="refund-coin-one" src="/account-assets/imgDecorCoin1.svg" alt="" />
            <img className="refund-coin-two" src="/account-assets/imgDecorCoin2.svg" alt="" />
            <i className="refund-arrow-horizontal" />
            <i className="refund-arrow-vertical" />
            <i className="refund-arrow-head-one" />
            <i className="refund-arrow-head-two" />
          </div>
          <div className="refund-balance-data">
            <span>Số dư khả dụng</span>
            <strong>{money.format(wallet?.available_balance || 0)}</strong>
            <small>{wallet?.available_balance ? "Có số dư khả dụng" : "Chưa có số dư"}</small>
          </div>
          <div className="refund-withdraw-action">
            <Action
              className="primary-button"
              aria-describedby={!banks.length ? "refund-bank-requirement" : undefined}
              disabled={!wallet?.available_balance || !banks.length}
              onClick={openWithdraw}
            >
              <ArrowDownToLine /> Rút tiền
            </Action>
            <p className="refund-withdraw-help" id="refund-bank-requirement">
              {!banks.length
                ? "Cần thêm tài khoản nhận tiền trước khi rút."
                : wallet?.available_balance
                  ? "Chuyển số dư về tài khoản ngân hàng của bạn."
                  : "Bạn chưa có số dư khả dụng để rút."}
            </p>
          </div>
          <div className="refund-reserved">
            <span>Đang xử lý / đang giữ</span>
            <b>{money.format(wallet?.reserved_balance || 0)}</b>
          </div>
        </section>
      <div className="refund-columns">
      <section className="refund-section refund-history-section">
        <div className="refund-section-title">
          <div>
            <span className="eyebrow">DÒNG TIỀN</span>
            <h2>Lịch sử hoàn tiền</h2>
            <p>Theo dõi trạng thái các khoản hoàn từ đơn hàng.</p>
          </div>
        </div>
        <div className="refund-history-list">
          <span className="refund-history-count">{refundHistory.length} giao dịch</span>
          {refundHistory.length ? (
            refundHistory.map((item) => (
              <article key={item.id}>
                <div>
                  <b>
                    Hoàn tiền từ đơn #{String(item.order_id).padStart(4, "0")}
                  </b>
                  <span>Đơn hàng đã hủy hoặc bị từ chối</span>
                  <time>{dateTime.format(new Date(item.created_at))}</time>
                </div>
                <div className="refund-history-amount">
                  <strong>+{money.format(item.available_delta)}</strong>
                  <em>Đã hoàn tiền</em>
                </div>
              </article>
            ))
          ) : (
            <div className="refund-empty">
              <div className="refund-empty-art" aria-hidden="true">
                <img src="/account-assets/imgEmptyIconCircle.svg" alt="" />
                <i /><i /><i />
              </div>
              <b>Chưa có giao dịch hoàn tiền</b>
              <p>
                Khi có khoản hoàn từ đơn hàng, lịch sử sẽ xuất hiện tại đây.
              </p>
            </div>
          )}
        </div>
      </section>
      <div className="refund-side-column">
        <section className="refund-section refund-bank-section">
          <div className="refund-section-title">
            <div>
              <span className="eyebrow">NHẬN TIỀN</span>
              <h2>Tài khoản nhận tiền</h2>
              <p>Dùng để nhận tiền khi yêu cầu rút.</p>
            </div>
            {banks.length > 0 && <button
              className="outline-button"
              onClick={() => {
                setError("");
                setDialog("bank");
              }}
            >
              <Plus /> Thêm tài khoản
            </button>}
          </div>
          <div className="refund-bank-list">
            {banks.length ? (
              banks.map((bank) => (
                <article key={bank.id}>
                  <div className="refund-bank-icon">
                    {findBank(bank.bank_code) ? (
                      <BankLogo code={bank.bank_code} name={bank.bank_name} />
                    ) : (
                      <Landmark />
                    )}
                  </div>
                  <div className="refund-bank-info">
                    <b>{bank.bank_name}</b>
                    <span>{bank.account_holder_name}</span>
                    <strong>{bank.account_number_masked}</strong>
                  </div>
                  <div className="refund-bank-actions">
                    {bank.is_default ? (
                      <em>Mặc định</em>
                    ) : (
                      <button
                        disabled={busy}
                        onClick={() =>
                          void bankAction(() => api.setDefaultBank(bank.id))
                        }
                      >
                        Đặt làm mặc định
                      </button>
                    )}
                    <button
                      disabled={busy}
                      onClick={() => {
                        setError("");
                        setDeletingBank(bank);
                      }}
                    >
                      Xóa
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <div className="refund-empty bank-empty">
                <div className="refund-bank-empty-icon" aria-hidden="true">
                  <img src="/account-assets/imgBankIconCircle.svg" alt="" />
                  <Landmark />
                </div>
                <b>Chưa có tài khoản ngân hàng</b>
                <p>
                  Thêm tài khoản để có thể rút số dư.
                </p>
                <button
                  className="primary-button"
                  onClick={() => {
                    setError("");
                    setDialog("bank");
                  }}
                >
                  <Plus /> Thêm tài khoản
                </button>
              </div>
            )}
          </div>
        </section>

      <section className="refund-section refund-withdrawal-section">
        <div className="refund-section-title"><h2>Lịch sử rút tiền</h2></div>
        <div className="withdrawal-list">
          {wallet?.withdrawals.length ? (
            wallet.withdrawals.map((item) => (
              <article key={item.id}>
                <div>
                  <b>Yêu cầu #{item.id}</b>
                  <span>
                    {item.bank_name_snapshot} · •••• {item.account_last4}
                  </span>
                  <time>{dateTime.format(new Date(item.requested_at))}</time>
                  {item.admin_note && (
                    <p className="withdrawal-admin-note">{item.admin_note}</p>
                  )}
                </div>
                <strong>{money.format(item.amount)}</strong>
                <em className="transaction-status" data-tone={requestTone[item.status] || "neutral"}>
                  {statusLabel[item.status] || item.status}
                </em>
              </article>
            ))
          ) : (
            <div className="refund-empty">
              Bạn chưa có yêu cầu rút tiền nào.
            </div>
          )}
        </div>
      </section>
      </div>
      </div>
      {deletingBank && (
        <AccountModal
          title="Xóa tài khoản ngân hàng"
          description="Bạn có chắc muốn xóa tài khoản nhận tiền này?"
          width={500}
          busy={busy}
          onClose={() => setDeletingBank(null)}
          footer={
            <>
              <button
                className="outline-button"
                disabled={busy}
                onClick={() => setDeletingBank(null)}
              >
                Hủy
              </button>
              <button
                className="primary-button"
                disabled={busy}
                onClick={() =>
                  void bankAction(async () => {
                    await api.deleteBank(deletingBank.id);
                    setDeletingBank(null);
                  })
                }
              >
                Xóa tài khoản
              </button>
            </>
          }
        >
          <b>{deletingBank.bank_name}</b>
          <p>{deletingBank.account_number_masked}</p>
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
        </AccountModal>
      )}
      {dialog && (
        <AccountModal
          title={
            dialog === "bank"
              ? "Thêm tài khoản ngân hàng"
              : "Tạo yêu cầu rút tiền"
          }
          description="Thông tin này được dùng để xử lý yêu cầu rút tiền."
          onClose={() => setDialog(null)}
          busy={busy}
          width={530}
          footer={
            <>
              <button
                type="button"
                className="outline-button"
                disabled={busy}
                onClick={() => setDialog(null)}
              >
                Hủy
              </button>
              <Action loading={busy} loadingLabel="Đang gửi…"
                form="account-refund-form"
                type="submit"
                className="primary-button"
                disabled={
                  busy ||
                  (dialog === "withdraw" &&
                    (amount <= 0 ||
                      amount > (wallet?.available_balance || 0) ||
                      !bankId))
                }
              >
                {dialog === "bank"
                    ? "Lưu tài khoản"
                    : "Xác nhận rút tiền"}
              </Action>
            </>
          }
        >
          {dialog === "bank" ? (
            <>
              <span className="eyebrow">TÀI KHOẢN NHẬN TIỀN</span>
              <p>Thông tin này sẽ được dùng cho yêu cầu rút tiền.</p>
              <form
                id="account-refund-form"
                onSubmit={addBank}
                className="refund-dialog-form"
                noValidate
              >
                <label>Ngân hàng *</label>
                <div className={`bank-selector${bankMenuOpen ? " open" : ""}`}>
                  <button
                    type="button"
                    className="bank-selector-trigger"
                    aria-haspopup="listbox"
                    aria-expanded={bankMenuOpen}
                    onClick={() => setBankMenuOpen((open) => !open)}
                  >
                    {form.bankCode ? (
                      <>
                        <span>{form.bankName}</span>
                        <span>
                          <BankLogo code={form.bankCode} />
                          <ChevronDown />
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="placeholder">Chọn ngân hàng</span>
                        <ChevronDown />
                      </>
                    )}
                  </button>
                  {bankMenuOpen && (
                    <div className="bank-selector-menu" role="listbox">
                      {supportedBanks.map((bank) => (
                        <button
                          type="button"
                          role="option"
                          aria-selected={form.bankCode === bank.code}
                          key={bank.code}
                          onClick={() => {
                            setForm({
                              ...form,
                              bankCode: bank.code,
                              bankName: bank.name,
                            });
                            setBankErrors({ ...bankErrors, bank: "" });
                            setBankMenuOpen(false);
                          }}
                        >
                          <span>{bank.name}</span>
                          <BankLogo code={bank.code} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {bankErrors.bank && (
                  <small className="field-error">{bankErrors.bank}</small>
                )}
                <label>
                  Số tài khoản *
                  <input
                    inputMode="numeric"
                    value={form.accountNumber}
                    onChange={(event) => {
                      setForm({ ...form, accountNumber: event.target.value });
                      setBankErrors({ ...bankErrors, accountNumber: "" });
                    }}
                    maxLength={50}
                  />
                  {bankErrors.accountNumber && (
                    <small className="field-error">
                      {bankErrors.accountNumber}
                    </small>
                  )}
                </label>
                <label>
                  Tên chủ tài khoản *
                  <input
                    value={form.accountHolderName}
                    onChange={(event) => {
                      setForm({
                        ...form,
                        accountHolderName: event.target.value.toUpperCase(),
                      });
                      setBankErrors({ ...bankErrors, accountHolderName: "" });
                    }}
                    maxLength={180}
                  />
                  {bankErrors.accountHolderName && (
                    <small className="field-error">
                      {bankErrors.accountHolderName}
                    </small>
                  )}
                </label>
              </form>
            </>
          ) : (
            <>
              <span className="eyebrow">RÚT TIỀN</span>
              <div className="withdraw-available">
                <span>Số dư khả dụng</span>
                <strong>{money.format(wallet?.available_balance || 0)}</strong>
              </div>
              <form
                id="account-refund-form"
                onSubmit={withdraw}
                className="refund-dialog-form"
              >
                <label>
                  Số tiền
                  <input data-control="" data-density="comfortable" aria-invalid={amount > (wallet?.available_balance || 0) || undefined} aria-describedby={amount > (wallet?.available_balance || 0) ? "withdraw-amount-error" : undefined}
                    type="number"
                    min="1"
                    step="1"
                    max={wallet?.available_balance || 0}
                    value={amount || ""}
                    onChange={(event) => setAmount(Number(event.target.value))}
                    required
                  />
                </label>
                {amount > (wallet?.available_balance || 0) && (
                  <small id="withdraw-amount-error" data-field-error="">
                    Số tiền không được vượt quá số dư khả dụng.
                  </small>
                )}
                <label>
                  Tài khoản nhận
                  <select data-control="" data-density="comfortable"
                    value={bankId}
                    onChange={(event) => setBankId(Number(event.target.value))}
                    required
                  >
                    {banks.map((bank) => (
                      <option key={bank.id} value={bank.id}>
                        {bank.bank_name} · {bank.account_number_masked}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="withdraw-note">
                  BlueBook ghi nhận yêu cầu; quản trị viên sẽ chuyển khoản thủ
                  công sau khi kiểm tra.
                </p>
              </form>
            </>
          )}
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
        </AccountModal>
      )}
    </div>
  );
}
