import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AddressForm } from '../../features/addresses/AddressForm';
import { AccountModal } from './AccountModal';
import { formatAddressPhone, fullAddress } from '../../features/addresses/addressText';
import { api } from '../../services/api';
import { useToast } from '../../components/Toast';
import type { Address } from '../../types/app';
import './address-book.css';

const PAGE_SIZE = 4;
const addressArt = '/bluebook/version-a/account';

function addressLink(page: number, action?: 'new' | 'edit' | 'delete', id?: number) {
  const params = new URLSearchParams();
  if (page > 1) params.set('page', String(page));
  if (action) params.set(action, id === undefined ? '1' : String(id));
  return `/account/addresses${params.size ? `?${params}` : ''}`;
}

export function AddressesPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const newAddress = params.get('new') === '1';
  const editing = items.find(item => String(item.id) === params.get('edit'));
  const deleting = items.find(item => String(item.id) === params.get('delete'));
  const lastPage = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const currentPage = Math.min(lastPage, Math.max(1, Math.floor(Number(params.get('page')) || 1)));
  const start = (currentPage - 1) * PAGE_SIZE;
  const selectedPage = items.slice(start, start + PAGE_SIZE);
  const visiblePages = Array.from({ length: Math.min(lastPage, 5) }, (_, offset) =>
    Math.max(1, Math.min(currentPage - 2, lastPage - 4)) + offset,
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadFailed(false);
    api.addresses().then(data => { if (active) setItems(data); }).catch(() => {
      if (active) setLoadFailed(true);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);

  useEffect(() => { setError(''); }, [params]);

  const mutate = async (operation: () => Promise<unknown>, returnToPage: number, successMessage?: string) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await operation();
      setParams(returnToPage > 1 ? { page: String(returnToPage) } : {}, { replace: true });
      setReload(current => current + 1);
      if (successMessage) toast.success(successMessage);
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Không thể cập nhật địa chỉ.';
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <section className="address-book">
    <h2>Sổ địa chỉ</h2><p role="status">Đang tải địa chỉ…</p>
  </section>;

  if (loadFailed) return <section className="address-book">
    <h2>Sổ địa chỉ</h2><p role="alert">Không tải được địa chỉ.</p>
    <button className="address-book-primary" onClick={() => setReload(current => current + 1)}>Thử lại</button>
  </section>;

  return <section className="address-book">
    {deleting ? <>
      <h2>Xóa địa chỉ?</h2>
      <dl className="address-delete-details">
        <div><dt>Người nhận</dt><dd>{deleting.recipientName}</dd></div>
        <div><dt>Địa chỉ</dt><dd>{fullAddress(deleting)}</dd></div>
      </dl>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="address-delete-actions">
        <Link className="address-book-primary" to={addressLink(currentPage)}>Giữ địa chỉ</Link>
        <button type="button" disabled={busy}
          onClick={() => void mutate(() => api.deleteAddress(deleting.id), Math.min(currentPage, Math.max(1, Math.ceil((items.length - 1) / PAGE_SIZE))), 'Đã xóa địa chỉ.')}>
          {busy ? 'Đang xóa…' : 'Xóa địa chỉ'}
        </button>
      </div>
    </> : <>
      <header className="address-book-heading">
        <div>
          <h2>Sổ địa chỉ</h2>
          <p>{items.length ? `${items.length} địa chỉ nhận sách` : 'Chưa lưu địa chỉ nào'}</p>
        </div>
        {items.length > 0 && <Link className="address-book-primary" to={addressLink(currentPage, 'new')}>
          <Plus size={14} aria-hidden="true"/> Thêm địa chỉ
        </Link>}
      </header>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!items.length ? <div className="address-book-empty">
        <img src={`${addressArt}/address-empty.svg`} alt=""/>
        <h3>Bạn muốn nhận sách ở đâu?</h3>
        <p>Lưu địa chỉ để chọn nhanh khi đặt hàng.</p>
        <Link className="address-book-primary" to={addressLink(currentPage, 'new')}>Thêm địa chỉ</Link>
      </div> : <>
        <div className="address-book-grid">
          {selectedPage.map(address => <article className="address-book-card" data-default={address.isDefault} key={address.id}>
            <header>
              <img src={`${addressArt}/address-pin.svg`} alt=""/>
              <div><h3>{address.recipientName}</h3><span>{formatAddressPhone(address.phone)}</span></div>
              {address.isDefault && <span className="address-book-badge">Mặc định</span>}
            </header>
            <p>{fullAddress(address)}</p>
            {address.note && <small>Ghi chú · {address.note}</small>}
            <footer>
              <Link to={addressLink(currentPage, 'edit', address.id)} aria-label={`Sửa địa chỉ của ${address.recipientName}`}>
                <img src={`${addressArt}/address-edit.svg`} alt=""/> Sửa
              </Link>
              <Link to={addressLink(currentPage, 'delete', address.id)} aria-label={`Xóa địa chỉ của ${address.recipientName}`}>
                <img src={`${addressArt}/address-delete.svg`} alt=""/>
              </Link>
              {!address.isDefault && <button type="button" disabled={busy}
                onClick={() => void mutate(() => api.setDefaultAddress(address.id), 1, 'Đã đặt làm địa chỉ mặc định.')}>Đặt làm mặc định</button>}
            </footer>
          </article>)}
        </div>
        {lastPage > 1 && <nav className="address-book-pagination" aria-label="Phân trang sổ địa chỉ">
          <span>{start + 1}–{Math.min(start + PAGE_SIZE, items.length)} trong {items.length} địa chỉ</span>
          <div>
            {currentPage > 1 && <Link to={addressLink(currentPage - 1)} aria-label="Trang trước"><ChevronLeft size={17}/></Link>}
            {visiblePages.map(page => <Link key={page} to={addressLink(page)}
              aria-label={`Trang ${page}`} aria-current={page === currentPage ? 'page' : undefined}>{page}</Link>)}
            {currentPage < lastPage && <Link to={addressLink(currentPage + 1)} aria-label="Trang sau"><ChevronRight size={17}/></Link>}
          </div>
        </nav>}
      </>}
    </>}
    {(newAddress || editing) && <AccountModal title={editing ? 'Sửa địa chỉ' : 'Thêm địa chỉ'} description="Thông tin này sẽ được dùng để giao sách đến bạn." width={620} busy={busy} onClose={() => setParams(currentPage > 1 ? { page: String(currentPage) } : {}, { replace: true })}>
      {error && <p className="form-error" role="alert">{error}</p>}
      <AddressForm key={editing?.id ?? 'new'} formId="account-address-form" initial={editing} busy={busy} vietnamPhone requireAdministrative multilineAddress submitLabel={editing ? 'Lưu thay đổi' : 'Lưu địa chỉ'}
        onCancel={() => setParams(currentPage > 1 ? { page: String(currentPage) } : {}, { replace: true })}
        onSubmit={value => mutate(() => editing ? api.updateAddress(editing.id, value) : api.createAddress(value), editing ? currentPage : Math.ceil((items.length + 1) / PAGE_SIZE), editing ? 'Đã cập nhật địa chỉ.' : 'Đã thêm địa chỉ.')}/>
    </AccountModal>}
  </section>;
}
