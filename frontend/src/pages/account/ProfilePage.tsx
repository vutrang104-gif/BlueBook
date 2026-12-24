import { Camera, Pencil, ShieldCheck, UserRound } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../../features/store/StoreContext';
import { useToast } from '../../components/Toast';
import { api } from '../../services/api';
import type { AccountProfile } from '../../types/app';

export function ProfilePage() {
  const { refreshSession } = useStore();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const editing = params.get('edit') === '1';
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [defaultAddress, setDefaultAddress] = useState('Đang tải…');
  const [avatarOpen, setAvatarOpen] = useState(false);
  const avatarDialog = useRef<HTMLDialogElement>(null);
  const [avatarFile, setAvatarFile] = useState<File>();
  const [avatarPreview, setAvatarPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.accountProfile().then(data => {
      if (!active) return;
      setProfile(data);
      setName(data.name);
      setPhone(data.phone ?? '');
    }).catch(() => {
      if (active) setError('Không tải được hồ sơ.');
    });
    api.addresses().then(addresses => {
      if (!active) return;
      const address = addresses.find(item => item.isDefault);
      setDefaultAddress(address
        ? [address.addressLine, address.ward, address.district, address.province].filter(Boolean).join(', ')
        : 'Chưa có địa chỉ mặc định');
    }).catch(() => {
      if (active) setDefaultAddress('Không tải được địa chỉ');
    });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview('');
      return;
    }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  useEffect(() => {
    const dialog = avatarDialog.current;
    if (avatarOpen && dialog && !dialog.open) dialog.showModal();
    if (!avatarOpen && dialog?.open) dialog.close();
  }, [avatarOpen]);

  function changeEditing(next: boolean, replace = false) {
    setError('');
    setParams(current => {
      const updated = new URLSearchParams(current);
      if (next) updated.set('edit', '1');
      else updated.delete('edit');
      return updated;
    }, { replace });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const updated = await api.updateProfile(name, phone);
      setProfile(updated);
      await refreshSession();
      setStatus('Đã cập nhật thông tin cá nhân.');
      toast.success('Đã cập nhật thông tin cá nhân.');
      changeEditing(false, true);
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Không thể cập nhật hồ sơ.';
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  function closeAvatar() {
    setAvatarOpen(false);
    setAvatarFile(undefined);
    setError('');
  }

  async function uploadAvatar() {
    if (!avatarFile || busy) return;
    if (avatarFile.size > 5 * 1024 * 1024) {
      setError('Ảnh đại diện tối đa 5 MB.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      setProfile(await api.uploadAvatar(avatarFile));
      await refreshSession();
      setStatus('Đã cập nhật ảnh đại diện.');
      toast.success('Đã cập nhật ảnh đại diện.');
      closeAvatar();
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Không tải được ảnh.';
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return <section className="account-profile-view" aria-labelledby="account-profile-title">
    <header className="acct-page-head">
      <h1 id="account-profile-title">Thông tin cá nhân</h1>
      <p>Quản lý hồ sơ, thông tin liên hệ và cách bạn đăng nhập vào BlueBook.</p>
    </header>
    {!profile ? (error ? <div role="alert">
      <p>{error}</p>
      <button type="button" className="account-profile-primary" onClick={() => { setError(''); setAttempt(value => value + 1); }}>Thử lại</button>
    </div> : <p role="status">Đang tải hồ sơ…</p>) : <>
      <div className="acct-profile-grid">
        <div className="acct-card acct-profile-avatar-card">
          <span className="account-profile-summary-avatar" aria-hidden="true">
            {profile.avatarUrl ? <img src={profile.avatarUrl} alt=""/> : (Array.from(profile.name.trim() || '')[0]?.toLocaleUpperCase('vi') || '•')}
          </span>
          <strong>{profile.name}</strong>
          <span className="acct-muted">Tài khoản BlueBook</span>
          <button type="button" className="acct-btn-outline" onClick={() => { setError(''); setAvatarOpen(true); }}>
            <Camera size={14} aria-hidden="true"/> Thay ảnh
          </button>
          <small>JPG hoặc PNG · tối đa 5 MB</small>
        </div>

        <form className="acct-card acct-profile-info-card" onSubmit={save}>
          <div className="acct-card-head">
            <div>
              <h2><span className="profile-section-icon"><UserRound size={16} aria-hidden="true"/></span>Thông tin cơ bản</h2>
              <p>Cập nhật thông tin hiển thị trên tài khoản của bạn.</p>
            </div>
            {!editing && <button type="button" className="acct-btn-outline" onClick={() => {
              setName(profile.name);
              setPhone(profile.phone ?? '');
              setStatus('');
              changeEditing(true);
            }}><Pencil size={13} aria-hidden="true"/> Sửa</button>}
          </div>
          <dl className="acct-profile-fields">
            <div>
              <dt>HỌ VÀ TÊN</dt>
              <dd>{editing ? <input aria-label="Họ và tên" autoComplete="name" required minLength={2} maxLength={180} value={name} onChange={event => setName(event.target.value)}/> : profile.name}</dd>
            </div>
            <div>
              <dt>EMAIL</dt>
              <dd>{profile.email}<small className="profile-email-note">Email đăng ký không thể thay đổi.</small></dd>
            </div>
            <div>
              <dt>ĐIỆN THOẠI</dt>
              <dd>{editing ? <input aria-label="Điện thoại" type="tel" autoComplete="tel" maxLength={30} value={phone} onChange={event => setPhone(event.target.value)}/> : (profile.phone || 'Chưa cập nhật')}</dd>
            </div>
            <div className="acct-profile-address-row">
              <div>
                <dt>ĐỊA CHỈ MẶC ĐỊNH</dt>
                <dd>{defaultAddress}</dd>
              </div>
              <Link className="acct-link-inline" to="/account/addresses">Quản lý địa chỉ</Link>
            </div>
          </dl>
          {error && !avatarOpen && <p className="form-error" role="alert">{error}</p>}
          {editing && <div className="profile-inline-actions"><button type="button" className="acct-btn-outline" disabled={busy} onClick={() => changeEditing(false, true)}>Hủy</button><button className="account-profile-primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu thay đổi'}</button></div>}
        </form>
      </div>

      <div className="acct-card acct-profile-security-card">
        <div>
          <span className="acct-kicker"><span className="profile-section-icon"><ShieldCheck size={16} aria-hidden="true"/></span>TÀI KHOẢN &amp; BẢO MẬT</span>
          <h3>Phương thức đăng nhập</h3>
          <p>Email và mật khẩu</p>
          <small>Bạn có thể đổi mật khẩu trong mục Bảo mật.</small>
        </div>
        <Link className="acct-btn-outline" to="/account/security">
          <ShieldCheck size={15} aria-hidden="true"/> Đi tới Bảo mật
        </Link>
      </div>
    </>}
    <dialog ref={avatarDialog} className="profile-avatar-dialog" aria-labelledby="avatar-dialog-title" onCancel={event => { event.preventDefault(); if (!busy) closeAvatar(); }}>
      <div className="profile-avatar-dialog-head">
        <div><h2 id="avatar-dialog-title">Thay ảnh đại diện</h2><p>Cập nhật ảnh hiển thị cho tài khoản BlueBook.</p></div>
        <button type="button" className="profile-avatar-close" aria-label="Đóng" disabled={busy} onClick={closeAvatar}>×</button>
      </div>
      {profile && <div className="profile-avatar-dialog-preview"><div className="account-avatar-preview">{avatarPreview || profile.avatarUrl ? <img src={avatarPreview || profile.avatarUrl || ''} alt="Ảnh đại diện xem trước"/> : profile.name.trim().slice(0, 1).toUpperCase()}</div></div>}
      <label className="profile-avatar-upload"><span aria-hidden="true">+</span><strong>Chọn ảnh từ thiết bị</strong><small>JPG, PNG, WebP hoặc AVIF · tối đa 5 MB</small><input aria-label="Chọn tệp ảnh" type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy} onChange={event => { setError(''); setAvatarFile(event.target.files?.[0]); }}/></label>
      {avatarFile && <p className="profile-avatar-filename">{avatarFile.name}</p>}
      <p className="profile-avatar-note">Ảnh vuông sẽ hiển thị đẹp nhất. BlueBook sẽ cắt ảnh theo khung tròn.</p>
      {error && avatarOpen && <p className="form-error" role="alert">{error}</p>}
      <div className="profile-avatar-actions"><button type="button" disabled={busy} onClick={closeAvatar}>Hủy</button><button type="button" className="account-profile-primary" disabled={!avatarFile || busy} onClick={() => void uploadAvatar()}>{busy ? 'Đang tải…' : 'Lưu ảnh'}</button></div>
    </dialog>
    {status && <p className="account-profile-status" role="status">{status}</p>}
  </section>;
}
