import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useToast } from '../../components/Toast';
import { VoucherCard } from '../../components/VoucherCard';
import { useModalLifecycle } from '../../components/useModalLifecycle';
import { voucherAllowanceLabel } from '../../features/store/voucherAllowance';
import type { SavedVoucher, UsedVoucher } from '../../types/app';
import './account-vouchers-version-a.css';

const money = (value: number) => `${value.toLocaleString('vi-VN')}₫`;
const date = (value: string) => new Date(value).toLocaleDateString('vi-VN');
const PAGE_SIZE = 4;
const labels = {
  active: 'Đang diễn ra',
  scheduled: 'Sắp diễn ra',
  expired: 'Đã hết hạn',
  disabled: 'Ngừng áp dụng',
  exhausted: 'Hết lượt phát hành',
  user_exhausted: 'Bạn đã dùng hết lượt',
};
const scopes = { order: 'Toàn đơn', book: 'Theo sách', category: 'Theo thể loại' };
const benefit = (voucher: SavedVoucher) => voucher.discountType === 'percentage'
  ? `${voucher.discountValue}%` : money(voucher.discountValue);
const isValid = (voucher: SavedVoucher) => voucher.status === 'active' || voucher.status === 'scheduled';

function walletLink(tab: string, page = 1, details?: number) {
  const query = new URLSearchParams();
  if (tab !== 'active') query.set('tab', tab);
  if (page > 1) query.set('page', String(page));
  if (details) query.set('voucher', String(details));
  return `/account/vouchers${query.size ? `?${query}` : ''}`;
}

function voucherDate(voucher: SavedVoucher) {
  switch (voucher.status) {
    case 'scheduled': return `Từ ${date(voucher.startAt)}`;
    case 'expired': return `Hết hạn ngày ${date(voucher.endAt)}`;
    case 'disabled': return 'Ưu đãi đã ngừng áp dụng';
    case 'exhausted': return 'Đã hết lượt toàn chương trình';
    case 'user_exhausted': return 'Đã dùng hết lượt cá nhân';
    default: return `HSD ${date(voucher.endAt)}`;
  }
}

export function VouchersPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const requestedVoucher = params.get('voucher');
  const filter = params.get('tab');
  const tab = filter === 'inactive' || filter === 'used' ? filter : 'active';
  const [saved, setSaved] = useState<SavedVoucher[]>([]);
  const [used, setUsed] = useState<UsedVoucher[]>([]);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [codeError, setCodeError] = useState('');
  const [reload, setReload] = useState(0);
  const active = saved.filter(isValid);
  const inactive = saved.filter(item => !isValid(item));
  const list = tab === 'active' ? active : inactive;
  const total = tab === 'used' ? used.length : list.length;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.max(1, Math.min(lastPage, Math.floor(Number(params.get('page')) || 1)));
  const start = (page - 1) * PAGE_SIZE;
  const details = saved.find(item => String(item.id) === requestedVoucher);

  useEffect(() => {
    let activeRequest = true;
    setLoading(true);
    Promise.all([api.savedVouchers(), api.usedVouchers()]).then(([wallet, history]) => {
      if (activeRequest) {
        setSaved(wallet);
        setUsed(history);
      }
    }).catch(() => { if (activeRequest) setError('Không thể tải ví voucher.'); })
      .finally(() => { if (activeRequest) setLoading(false); });
    return () => { activeRequest = false; };
  }, [reload, requestedVoucher]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!code.trim()) { setCodeError('Vui lòng nhập mã voucher.'); toast.info('Vui lòng nhập mã voucher.'); return; }
    setBusy(true);
    setCodeError('');
    try {
      const existed = saved.some(item => item.code === code.trim().toUpperCase());
      await api.saveVoucher(code.trim());
      if (existed) toast.info('Voucher đã có trong ví.');
      else toast.success('Đã lưu voucher vào ví.');
      setCode('');
      setReload(value => value + 1);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Không thể lưu voucher.';
      setCodeError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    setBusy(true);
    setError('');
    try {
      await api.removeSavedVoucher(id);
      setSaved(wallet => wallet.filter(item => item.id !== id));
      toast.info('Đã bỏ voucher khỏi ví.');
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Không thể bỏ voucher khỏi ví.';
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };


  return <section className="version-a-voucher-wallet">
    <header className="version-a-wallet-heading">
      <h2>Ví voucher</h2>
      <form onSubmit={save}>
        <input aria-label="Mã voucher" placeholder="Nhập mã voucher" maxLength={100}
          aria-invalid={Boolean(codeError)} value={code} disabled={busy}
          onChange={event => { setCode(event.target.value.toUpperCase()); setCodeError(''); }}/>
        <button className="version-a-voucher-primary" type="submit" disabled={busy}>Lưu mã</button>
      </form>
    </header>
    {error && <p className="form-error" role="alert">{error}</p>}
    <nav className="version-a-voucher-tabs" aria-label="Lọc ví voucher">
      {[['active', 'Đã lưu', active.length], ['inactive', 'Hết hiệu lực', inactive.length], ['used', 'Đã sử dụng', used.length]].map(([value, label, count]) =>
        <Link key={value} to={walletLink(String(value))} aria-current={value === tab ? 'page' : undefined}>{label} ({count})</Link>)}
    </nav>
    {loading ? <p role="status">Đang tải ví voucher…</p> : !total ? <p className="version-a-wallet-empty">
      {tab === 'active' ? 'Bạn chưa lưu voucher nào còn hiệu lực.' : tab === 'inactive' ? 'Chưa có voucher hết hiệu lực.' : 'Bạn chưa sử dụng voucher nào.'}
    </p> : <div className="version-a-voucher-grid">
      {tab === 'used' ? used.slice(start, start + PAGE_SIZE).map(item =>
        <VoucherCard key={item.id} variant="history" benefit={money(item.discountAmount)} code={item.code} name={item.name}
          tone="used" status="Đã dùng" details={`Đã tiết kiệm ${money(item.discountAmount)}`}
          footer={<><span>Ngày dùng {date(item.usedAt)}</span> · <Link to={`/orders?orderId=${item.orderId}`}>Đơn #{item.orderId}</Link></>}/>
      ) : list.slice(start, start + PAGE_SIZE).map(item =>
        <VoucherCard key={item.id} variant="wallet" benefit={benefit(item)} code={item.code} name={item.name}
          tone={item.status} status={labels[item.status]} allowance={voucherAllowanceLabel(item)}
          details={<>{scopes[item.scope]}{item.minimumOrderAmount > 0 && ` · Từ ${money(item.minimumOrderAmount)}`}{item.maximumDiscount && ` · Tối đa ${money(item.maximumDiscount)}`}</>}
          footer={voucherDate(item)}
          action={<>
            <Link to={walletLink(tab, page, item.id)}>Điều kiện</Link>
            {item.status === 'active' && <Link to="/books">Dùng ngay</Link>}
            <button type="button" disabled={busy} aria-label={`Bỏ ${item.code} khỏi ví`} onClick={() => void remove(item.id)}>
              <img src="/bluebook/version-a/account/voucher-trash.svg" alt=""/>
            </button>
          </>}/>
      )}
    </div>}
    {lastPage > 1 && <nav className="version-a-voucher-pagination" aria-label="Phân trang voucher">
      <span>{start + 1}–{Math.min(start + PAGE_SIZE, total)} trong {total} voucher</span>
      <div>
        {page > 1 && <Link to={walletLink(tab, page - 1)} aria-label="Trang trước">‹</Link>}
        {Array.from({ length: Math.min(lastPage, 5) }, (_, index) => Math.max(1, Math.min(page - 2, lastPage - 4)) + index)
          .map(number => <Link key={number} to={walletLink(tab, number)} aria-label={`Trang ${number}`} aria-current={page === number ? 'page' : undefined}>{number}</Link>)}
        {page < lastPage && <Link to={walletLink(tab, page + 1)} aria-label="Trang sau">›</Link>}
      </div>
    </nav>}
    {details && <VoucherConditions voucher={details} onClose={() => navigate(walletLink(tab, page))}/>}
    {tab === 'used' && used.length > 0 && <p className="version-a-voucher-savings">
      Tổng tiền đã tiết kiệm <strong>{money(used.reduce((sum, item) => sum + item.discountAmount, 0))}</strong>
    </p>}
  </section>;
}

function VoucherConditions({ voucher, onClose }: { voucher: SavedVoucher; onClose: () => void }) {
  const dialog = useRef<HTMLElement>(null);
  useModalLifecycle(dialog, onClose, { initialFocus: '[aria-label="Đóng"]' });
  const conditions = [
    ['Mã ưu đãi', voucher.code],
    ['Mức giảm', `${benefit(voucher)}${voucher.discountType === 'percentage' ? ' giá trị đủ điều kiện' : ''}`],
    ['Phạm vi', scopes[voucher.scope]],
    ['Đơn tối thiểu', money(voucher.minimumOrderAmount)],
    ...(voucher.maximumDiscount ? [['Giảm tối đa', money(voucher.maximumDiscount)]] : []),
    ['Hạn sử dụng', date(voucher.endAt)],
    ['Lượt còn lại', voucherAllowanceLabel(voucher) || labels[voucher.status]],
  ];
  return <div className="voucher-conditions-overlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={dialog} className="voucher-conditions-modal" role="dialog" aria-modal="true" aria-labelledby="voucher-conditions-title" tabIndex={-1}>
      <header><div><span>ĐIỀU KIỆN ƯU ĐÃI</span><h2 id="voucher-conditions-title">{voucher.name}</h2></div><button type="button" aria-label="Đóng" onClick={onClose}>×</button></header>
      <dl className="version-a-voucher-conditions">{conditions.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {voucher.description && <p className="voucher-conditions-description">{voucher.description}</p>}
      <button className="version-a-voucher-primary" type="button" onClick={onClose}>Đã hiểu</button>
    </section>
  </div>;
}
