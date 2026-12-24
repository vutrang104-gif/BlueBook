import { useEffect, useState, type FormEvent } from 'react';
import { ReceiptText } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { supportedBanks } from '../../components/BankLogo';
import { api } from '../../services/api';
import { useToast } from '../../components/Toast';
import { useStore } from '../../features/store/StoreContext';
import type { BankAccount, RefundWallet } from '../../types/app';
import { AccountModal } from './AccountModal';
import './account-refunds-version-a.css';

const asset = '/bluebook/version-a/account';
const money = (value: number) => `${value.toLocaleString('vi-VN')} đ`;
const date = (value: string) => new Date(value).toLocaleDateString('vi-VN');
const states: Record<string, string> = { pending: 'Đang xử lý', completed: 'Hoàn thành', rejected: 'Bị từ chối' };
const refundPath = '/account/refunds';
const blankBank = { bankCode: '', accountNumber: '', accountHolderName: '' };
const PAGE_SIZE = 2;

export function RefundsPage() {
  const toast = useToast();
  const { user } = useStore();
  const [query, setQuery] = useSearchParams();
  const view = query.get('view');
  const tab = query.get('tab') === 'history' ? 'history' : 'requests';
  const [wallet, setWallet] = useState<RefundWallet | null>(null);
  const [banks, setBanks] = useState<BankAccount[]>([]);
  const [bankForm, setBankForm] = useState(blankBank);
  const [deleting, setDeleting] = useState<BankAccount | null>(null);
  const [adding, setAdding] = useState(false);
  const [bankDefault, setBankDefault] = useState(false);
  const [amount, setAmount] = useState('');
  const [bankId, setBankId] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const closeWithdraw = () => {
    setError('');
    setQuery(current => { const next = new URLSearchParams(current); next.delete('view'); return next; }, { replace: true });
  };
  const openBankForm = () => {
    setError('');
    setBankForm({ ...blankBank, accountHolderName: user?.name.toUpperCase() || '' });
    setBankDefault(false);
    setAdding(true);
  };

  useEffect(() => {
    let active = true;
    Promise.all([api.refundWallet(), api.bankAccounts()]).then(([next, bankList]) => {
      if (!active) return;
      setWallet(next);
      setBanks(bankList);
      setBankId(previous => bankList.some(bank => bank.id === previous) ? previous :
        bankList.find(bank => bank.is_default)?.id ?? bankList[0]?.id ?? 0);
    }).catch(() => { if (active) setError('Không tải được ví hoàn tiền.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);

  const mutate = async (operation: () => Promise<unknown>, after?: () => void, successMessage?: string) => {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await operation();
      after?.();
      setReload(value => value + 1);
      if (successMessage) toast.success(successMessage);
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Không thể cập nhật ví hoàn tiền.';
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const saveBank = (event: FormEvent) => {
    event.preventDefault();
    const bank = supportedBanks.find(candidate => candidate.code === bankForm.bankCode);
    if (!bank) { setError('Vui lòng chọn ngân hàng.'); return; }
    void mutate(() => api.addBankAccount({ ...bankForm, bankName: bank.name, isDefault: banks.length === 0 || bankDefault }), () => {
      setBankForm(blankBank);
      setAdding(false);
    }, 'Đã thêm tài khoản ngân hàng.');
  };

  const withdraw = (event: FormEvent) => {
    event.preventDefault();
    const value = Number(amount);
    if (!wallet || !Number.isSafeInteger(value) || value <= 0 || value > wallet.available_balance || !banks.some(bank => bank.id === bankId)) {
      setError('Kiểm tra số tiền và tài khoản nhận tiền.');
      return;
    }
    void mutate(() => api.withdraw(value, bankId), () => {
      setMessage('Đã gửi yêu cầu rút tiền.');
      setAmount('');
      closeWithdraw();
    }, 'Đã gửi yêu cầu rút tiền.');
  };

  const allRefunds = wallet?.transactions.filter(item => item.type === 'ORDER_REFUND_CREDIT') ?? [];
  const allRequests = wallet?.withdrawals ?? [];
  const requestCount = allRequests.filter(item => item.status === 'pending').length;
  const total = tab === 'history' ? allRefunds.length : allRequests.length;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.max(1, Math.min(lastPage, Math.floor(Number(query.get('page')) || 1)));
  const start = (page - 1) * PAGE_SIZE;
  const help = !wallet?.available_balance ? 'Chưa có tiền để rút' : !banks.length ? 'Cần thêm tài khoản nhận tiền' : '';
  const defaultBank = banks.find(bank => bank.is_default) || banks[0];

  return <section className="version-a-refunds">
    <header className="acct-page-head">
      <h2>{view === 'banks' ? 'Tài khoản nhận tiền' : 'Hoàn tiền'}</h2>
      {view !== 'banks' && <p>Theo dõi tiền hoàn từ đơn hàng và nhận tiền về tài khoản của bạn.</p>}
    </header>
    {error && !adding && view !== 'withdraw' && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="form-success" role="status">{message}</p>}
    {loading ? <p role="status">Đang tải số dư hoàn tiền…</p> : !wallet ?
      <button className="refund-primary" onClick={() => { setError(''); setLoading(true); setReload(reload + 1); }}>Thử lại</button> :
      view === 'banks' ? <div className="version-a-banks-panel">
        {!banks.length ? <div className="version-a-banks-empty">
          <img src={`${asset}/refund-bank.svg`} alt=""/>
          <h3>Chưa có tài khoản ngân hàng</h3>
          <p>Thêm tài khoản ngân hàng để nhận tiền khi bạn gửi yêu cầu rút từ ví hoàn tiền.</p>
          <div className="refund-button-row">
            <button className="refund-primary" type="button" onClick={openBankForm}>Thêm tài khoản</button>
            <Link className="account-profile-secondary" to={refundPath}>← Về ví hoàn tiền</Link>
          </div>
        </div> : <>
          <div className="version-a-bank-list">
            {banks.map(bank => <article key={bank.id}>
              <span>{bank.bank_name}</span>
              <strong>{bank.account_number_masked} · {bank.account_holder_name}{bank.is_default && ' · Mặc định'}</strong>
              <div>
                {!bank.is_default && <button type="button" disabled={busy} onClick={() => void mutate(() => api.setDefaultBank(bank.id), undefined, 'Đã đặt làm tài khoản mặc định.')}>Đặt mặc định</button>}
                <button type="button" disabled={busy} onClick={() => { setError(''); setDeleting(bank); }}>Xóa</button>
              </div>
            </article>)}
          </div>
          <div className="refund-button-row">
            <button className="refund-primary" type="button" onClick={openBankForm}>Thêm tài khoản</button>
            <Link className="account-profile-secondary" to={refundPath}>← Về ví hoàn tiền</Link>
          </div>
        </>}
      </div> : <>
        <div className="acct-refund-hero-card">
          <div className="acct-refund-hero-main">
            <div className="acct-refund-hero-top">
              <div>
                <span className="acct-kicker">SỐ DƯ KHẢ DỤNG</span>
                <strong className="acct-refund-amount">{money(wallet.available_balance)}</strong>
                {wallet.available_balance > 0 && <span className="acct-chip">Sẵn sàng rút tiền</span>}
              </div>
              <div className="acct-refund-hero-cta">
                {help ? <button className="refund-primary" disabled>Rút tiền</button> : <Link className="refund-primary" to={`${refundPath}?view=withdraw`}>Rút tiền</Link>}
                {help && <small>{help}</small>}
              </div>
            </div>
            {wallet.available_balance > 0 && <p className="acct-refund-note">Bạn có thể rút tiền về tài khoản ngân hàng đã liên kết.</p>}
            <div className="acct-refund-hold-row">
              <span>Đang xử lý / đang giữ</span>
              <strong>{money(wallet.reserved_balance)}</strong>
            </div>
          </div>
          <div className="acct-refund-hero-art" aria-hidden="true">
            <img src={`${asset}/refund-wallet-art-v2.png`} alt=""/>
          </div>
        </div>

        <div className="acct-refund-split">
          <div className="acct-refund-col">
            <header className="acct-section-head-stack">
              <h3>Lịch sử hoàn tiền</h3>
              <p>Theo dõi trạng thái các khoản hoàn từ đơn hàng.</p>
            </header>
            <div className="acct-card acct-refund-history-card">
              <div className="acct-refund-history-bar">
                <span className="acct-chip">{total} giao dịch</span>
                <nav className="acct-refund-pills" aria-label="Giao dịch hoàn tiền">
                  <Link to={`${refundPath}?tab=history`} aria-current={tab === 'history' ? 'page' : undefined}>Lịch sử hoàn</Link>
                  <Link to={refundPath} aria-current={tab === 'requests' ? 'page' : undefined}>Yêu cầu rút ({requestCount})</Link>
                </nav>
              </div>
              <div className="version-a-refund-transactions">
                {tab === 'history' ? allRefunds.slice(start, start + PAGE_SIZE).map(item => <article key={item.id}>
                  <img src={`${asset}/refund-bank.svg`} alt=""/>
                  <div><Link to={`/orders?orderId=${item.order_id}`}>Hoàn tiền từ đơn #{item.order_id}</Link><small>{date(item.created_at)}</small></div>
                  <span>Đã hoàn tiền</span><strong>+{money(item.available_delta)}</strong>
                </article>) : allRequests.slice(start, start + PAGE_SIZE).map(item => <article key={item.id}>
                  <img src={`${asset}/refund-bank.svg`} alt=""/>
                  <div><b>{item.bank_name_snapshot} · •••• {item.account_last4}</b>
                    <small>{date(item.requested_at)}{item.admin_note && ` · ${item.admin_note}`}</small></div>
                  <span data-status={item.status}>{states[item.status] || item.status}</span>
                  <strong>{money(item.amount)}</strong>
                </article>)}
                {!total && <div className="acct-empty-inline">
                  <span className="acct-refund-empty-icon" aria-hidden="true"><ReceiptText size={20}/></span>
                  <strong>{tab === 'history' ? 'Chưa có giao dịch hoàn tiền' : 'Chưa có yêu cầu rút tiền'}</strong>
                  <p>{tab === 'history' ? 'Khi có khoản hoàn từ đơn hàng, lịch sử sẽ xuất hiện tại đây.' : 'Các yêu cầu rút tiền về ngân hàng sẽ xuất hiện tại đây.'}</p>
                </div>}
              </div>
              {lastPage > 1 && <nav className="version-a-refund-pagination" aria-label="Phân trang giao dịch">
                <span>{start + 1}–{Math.min(start + PAGE_SIZE, total)} trong {total} giao dịch</span>
                <div>
                  {page > 1 && <Link to={`${refundPath}?tab=${tab}&page=${page - 1}`}>Trước</Link>}
                  <strong>{page} / {lastPage}</strong>
                  {page < lastPage && <Link to={`${refundPath}?tab=${tab}&page=${page + 1}`}>Sau</Link>}
                </div>
              </nav>}
            </div>
          </div>

          <div className="acct-refund-col">
            <header className="acct-section-head-stack">
              <h3>Tài khoản nhận tiền</h3>
              <p>Dùng để nhận tiền khi yêu cầu rút.</p>
            </header>
            <div className="acct-card acct-refund-bank-card">
              <span className="acct-bank-icon" aria-hidden="true"><img src={`${asset}/refund-bank.svg`} alt=""/></span>
              {defaultBank ? <>
                <strong>{defaultBank.bank_name}</strong>
                <p>{defaultBank.account_number_masked} · {defaultBank.account_holder_name}</p>
                <div className="acct-refund-bank-actions">
                  {defaultBank.is_default && <span className="acct-chip">Mặc định</span>}
                  <Link className="acct-btn-outline" to={`${refundPath}?view=banks`}>Quản lý ({banks.length})</Link>
                </div>
              </> : <>
                <strong>Chưa có tài khoản ngân hàng</strong>
                <p>Thêm tài khoản nhận tiền để có thể tạo yêu cầu rút khi có số dư.</p>
                <button type="button" className="refund-primary" onClick={openBankForm}>Thêm tài khoản</button>
              </>}
            </div>
          </div>
        </div>
      </>}
    {adding && <AccountModal title="Thêm tài khoản ngân hàng" description="Thêm tài khoản để nhận tiền hoàn từ BlueBook." width={560} busy={busy} onClose={() => { setAdding(false); setError(''); }}
      footer={<><button type="button" className="outline-button" disabled={busy} onClick={() => { setAdding(false); setError(''); }}>Hủy</button><button type="submit" form="refund-add-bank" className="refund-primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Thêm tài khoản'}</button></>}>
      <form id="refund-add-bank" className="refund-popup-form" onSubmit={saveBank}>
        <label>Ngân hàng<select aria-label="Ngân hàng" required value={bankForm.bankCode} onChange={event => setBankForm({ ...bankForm, bankCode: event.target.value })}>
          <option value="">Chọn ngân hàng</option>{supportedBanks.map(bank => <option key={bank.code} value={bank.code}>{bank.name}</option>)}
        </select></label>
        <label>Số tài khoản<input required maxLength={50} inputMode="numeric" placeholder="Nhập số tài khoản" value={bankForm.accountNumber} onChange={event => setBankForm({ ...bankForm, accountNumber: event.target.value })}/></label>
        <label>Tên chủ tài khoản<input required maxLength={180} value={bankForm.accountHolderName} onChange={event => setBankForm({ ...bankForm, accountHolderName: event.target.value })}/></label>
        <label className="refund-popup-check"><input type="checkbox" checked={!banks.length || bankDefault} disabled={!banks.length} onChange={event => setBankDefault(event.target.checked)}/>Đặt làm tài khoản mặc định</label>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </AccountModal>}
    {view === 'withdraw' && wallet && <AccountModal title="Yêu cầu rút tiền" description="Tiền sẽ được chuyển đến tài khoản ngân hàng bạn chọn." width={560} busy={busy} onClose={closeWithdraw}
      footer={<><button type="button" className="outline-button" disabled={busy} onClick={closeWithdraw}>Hủy</button><button type="submit" form="refund-withdraw" className="refund-primary" disabled={busy || !bankId || !wallet.available_balance}>{busy ? 'Đang gửi…' : 'Gửi yêu cầu'}</button></>}>
      <form id="refund-withdraw" className="refund-popup-form" onSubmit={withdraw}>
        <label>Tài khoản nhận tiền<select required value={bankId} onChange={event => setBankId(Number(event.target.value))}>
          {!banks.length && <option value={0}>Chưa có tài khoản nhận tiền</option>}
          {banks.map(bank => <option key={bank.id} value={bank.id}>{bank.bank_name} · {bank.account_number_masked} / {bank.account_holder_name}</option>)}
        </select></label>
        <label>Số tiền rút<input type="number" inputMode="numeric" min={1} step={1} max={wallet.available_balance} value={amount} onChange={event => setAmount(event.target.value)} placeholder="Nhập số tiền" required/></label>
        <p className="refund-popup-balance">Số dư khả dụng <strong>{money(wallet.available_balance)}</strong></p>
        {help && <p className="refund-popup-hint">{help}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </AccountModal>}
    {deleting && <AccountModal title="Xóa tài khoản ngân hàng" busy={busy} onClose={() => setDeleting(null)}
      description="Bạn có chắc muốn xóa tài khoản nhận tiền này?" width={600}
      footer={<>
        <button className="outline-button" onClick={() => setDeleting(null)} disabled={busy}>Hủy</button>
        <button className="refund-primary" disabled={busy} onClick={() => void mutate(() => api.deleteBank(deleting.id), () => setDeleting(null), 'Đã xóa tài khoản ngân hàng.')}>Xóa tài khoản</button>
      </>}>
      <p>{deleting.bank_name} · {deleting.account_number_masked}</p>
      {error && <p className="form-error" role="alert">{error}</p>}
    </AccountModal>}
  </section>;
}
