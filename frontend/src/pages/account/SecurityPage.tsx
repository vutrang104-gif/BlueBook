import { Check, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { useToast } from '../../components/Toast';
import type { AccountProfile } from '../../types/app';
import './account-membership-security.css';

const emptyForm = { current: '', next: '', confirm: '' };
const passwordFields = [
  ['current', 'Mật khẩu hiện tại', 'Nhập mật khẩu hiện tại', 'current-password'],
  ['next', 'Mật khẩu mới', 'Nhập mật khẩu mới', 'new-password'],
  ['confirm', 'Xác nhận mật khẩu', 'Nhập lại mật khẩu mới', 'new-password'],
] as const;

const formatDate = (value?: string) => (value ? new Date(value).toLocaleDateString('vi-VN') : '—');

export function SecurityPage() {
  const toast = useToast();
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [visible, setVisible] = useState<Partial<Record<keyof typeof emptyForm, boolean>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.accountProfile().then(value => { if (active) setProfile(value); }).catch(() => {
      if (active) setError('Không tải được thông tin bảo mật.');
    });
    return () => { active = false; };
  }, [attempt]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage('');
    if (form.next !== form.confirm) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await api.changePassword(form.current, form.next);
      setForm(emptyForm);
      setVisible({});
      setMessage('Đã đổi mật khẩu thành công.');
      toast.success('Đã đổi mật khẩu thành công.');
    } catch (reason) {
      const msg = reason instanceof Error ? reason.message : 'Không thể đổi mật khẩu.';
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const hasValidLength = form.next.length >= 6 && form.next.length <= 72;
  const hasLowercase = /[a-z]/.test(form.next);
  const hasUppercase = /[A-Z]/.test(form.next);
  const hasDigit = /\d/.test(form.next);
  const hasSpecialCharacter = /[^A-Za-z0-9\s]/.test(form.next);
  const hasNoWhitespace = Boolean(form.next) && !/\s/.test(form.next);
  const matchesConfirm = Boolean(form.confirm) && form.next === form.confirm;

  return <section className="version-a-security">
    <header className="acct-page-head">
      <h2>Bảo mật</h2>
      <p>Quản lý mật khẩu, phương thức đăng nhập và an toàn cho tài khoản BlueBook của bạn.</p>
    </header>
    {!profile ? error ? <>
      <p role="alert">{error}</p>
      <button type="button" className="account-version-primary" onClick={() => { setError(''); setAttempt(attempt + 1); }}>Thử lại</button>
    </> : <p role="status">Đang tải thông tin bảo mật…</p> : (
      <div className="acct-security-grid">
        <div className="acct-security-main">
          {profile.authProvider === 'google' ? <div className="acct-card acct-security-google-card">
            <span className="acct-icon-chip" aria-hidden="true"><ShieldCheck size={16}/></span>
            <h3>Bạn đăng nhập bằng Google</h3>
            <p>Tài khoản này sử dụng xác thực Google. Bạn có thể quản lý mật khẩu và bảo mật 2 lớp trực tiếp trong cài đặt tài khoản Google.</p>
            <a className="account-version-primary" href="https://myaccount.google.com/security" target="_blank" rel="noreferrer">Quản lý tài khoản Google</a>
          </div> : message ? <section className="acct-card acct-security-success-card" role="status">
            <span className="acct-chip">Đã lưu thay đổi</span>
            <h3>{message}</h3>
            <p>Mật khẩu mới của bạn đã được cập nhật cho các lần đăng nhập tiếp theo.</p>
            <div className="acct-security-actions">
              <Link className="account-version-primary" to="/account/profile">Về hồ sơ cá nhân</Link>
              <button type="button" className="acct-btn-outline" onClick={() => setMessage('')}>Đổi mật khẩu khác</button>
            </div>
          </section> : <form className="acct-card version-a-password-form" onSubmit={submit}>
            <div className="acct-card-head">
              <div>
                <h3>Đổi mật khẩu</h3>
                <p>Nên cập nhật mật khẩu định kỳ để giữ an toàn cho tài khoản.</p>
              </div>
              <span className="acct-icon-chip" aria-hidden="true"><KeyRound size={15}/></span>
            </div>
            {passwordFields.map(([key, label, placeholder, autocomplete]) => <div key={key} className="acct-field">
              <label htmlFor={`account-password-${key}`}>{label}</label>
              <div className="version-a-password-input">
                <input id={`account-password-${key}`} required
                  autoComplete={autocomplete} placeholder={placeholder} minLength={key === 'current' ? undefined : 6} maxLength={72}
                  type={visible[key] ? 'text' : 'password'} value={form[key]} disabled={busy}
                  onChange={event => setForm({ ...form, [key]: event.target.value })}/>
                <button type="button" aria-label={`${visible[key] ? 'Ẩn' : 'Hiện'} ${label.toLowerCase()}`}
                  aria-pressed={!!visible[key]} onClick={() => setVisible({ ...visible, [key]: !visible[key] })}>
                  {visible[key] ? <EyeOff size={16}/> : <Eye size={16}/>}
                </button>
              </div>
            </div>)}
            <ul className="acct-password-rules" aria-label="Tiêu chuẩn mật khẩu">
              <li data-ok={hasValidLength || undefined}><Check size={13} aria-hidden="true"/> Từ 6 đến 72 ký tự</li>
              <li data-ok={hasLowercase || undefined}><Check size={13} aria-hidden="true"/> Có chữ thường (a–z)</li>
              <li data-ok={hasUppercase || undefined}><Check size={13} aria-hidden="true"/> Có chữ hoa (A–Z)</li>
              <li data-ok={hasDigit || undefined}><Check size={13} aria-hidden="true"/> Có số</li>
              <li data-ok={hasSpecialCharacter || undefined}><Check size={13} aria-hidden="true"/> Có ký tự đặc biệt</li>
              <li data-ok={hasNoWhitespace || undefined}><Check size={13} aria-hidden="true"/> Không có khoảng trắng</li>
              <li data-ok={matchesConfirm || undefined}><Check size={13} aria-hidden="true"/> Mật khẩu xác nhận trùng khớp</li>
            </ul>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="account-version-primary" type="submit" disabled={busy}>{busy ? 'Đang cập nhật…' : 'Đổi mật khẩu'}</button>
          </form>}
        </div>

        <aside className="acct-security-side">
          <div className="acct-card acct-security-meta-card">
            <div className="acct-section-head">
              <h3>Trạng thái đăng nhập</h3>
              <span className="acct-chip">Đang hoạt động</span>
            </div>
            <dl className="acct-security-dl">
              <div>
                <dt>PHƯƠNG THỨC</dt>
                <dd>{profile.authProvider === 'google' ? 'Google (OAuth)' : 'Email & mật khẩu'}</dd>
              </div>
              <div>
                <dt>EMAIL TÀI KHOẢN</dt>
                <dd>{profile.email}</dd>
              </div>
              <div>
                <dt>NGÀY TẠO TÀI KHOẢN</dt>
                <dd>{formatDate(profile.createdAt)}</dd>
              </div>
            </dl>
          </div>

          <details className="acct-card acct-security-tips-card">
            <summary>Lưu ý an toàn</summary>
            <ul>
              <li><Check size={13} aria-hidden="true"/> Không dùng chung mật khẩu với các trang web khác.</li>
              <li><Check size={13} aria-hidden="true"/> Tránh dùng ngày sinh, số điện thoại hoặc chuỗi dễ đoán.</li>
              <li><Check size={13} aria-hidden="true"/> Nhớ đăng xuất khi dùng máy tính công cộng.</li>
            </ul>
          </details>
        </aside>
      </div>
    )}
  </section>;
}
