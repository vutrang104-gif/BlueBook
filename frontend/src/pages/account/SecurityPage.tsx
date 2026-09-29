import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import type { AccountProfile } from '../../types/app';

export function SecurityPage() {
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => { api.accountProfile().then(setProfile).catch(reason => setError(reason instanceof Error ? reason.message : 'Không tải được tài khoản')); }, []);
  const submit = async (event: React.FormEvent) => { event.preventDefault(); setError(''); setMessage(''); if (form.next !== form.confirm) return setError('Mật khẩu xác nhận không khớp'); setBusy(true); try { await api.changePassword(form.current, form.next); setForm({ current: '', next: '', confirm: '' }); setMessage('Đã đổi mật khẩu thành công.'); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể đổi mật khẩu'); } finally { setBusy(false); } };
  if (!profile) return <div className="notice">{error || 'Đang tải thông tin bảo mật…'}</div>;
  return <div className="security-page"><div className="account-section-heading"><h2>Bảo mật</h2></div>{profile?.authProvider === 'google' ? <div className="provider-note"><ShieldCheck/><div><b>Tài khoản được bảo vệ bởi Google</b><p>Bạn đăng nhập bằng Google nên không có mật khẩu cục bộ tại BlueBook.</p></div></div> : <form className="account-form security-form" onSubmit={submit}><h3>Đổi mật khẩu</h3><label><span>Mật khẩu hiện tại</span><input required type="password" value={form.current} onChange={event => setForm({ ...form, current: event.target.value })}/></label><label><span>Mật khẩu mới</span><input required type="password" minLength={6} maxLength={72} value={form.next} onChange={event => setForm({ ...form, next: event.target.value })}/><small>Gồm chữ hoa, chữ thường, số và ký tự đặc biệt.</small></label><label><span>Xác nhận mật khẩu mới</span><input required type="password" value={form.confirm} onChange={event => setForm({ ...form, confirm: event.target.value })}/></label>{error && <div className="form-error">{error}</div>}{message && <div className="form-success">{message}</div>}<div className="security-form-actions"><button className="primary-button" disabled={busy}>{busy ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}</button></div></form>}</div>;
}
