import { useEffect, useRef, useState } from 'react';
import { BookOpen, Eye, EyeOff, ShieldCheck, X } from 'lucide-react';
import { api } from '../services/api';
import type { User } from '../types/app';

declare global {
  interface Window { google?: { accounts: { id: { initialize(options: { client_id: string; callback: (response: { credential: string }) => void }): void; renderButton(element: HTMLElement, options: Record<string, unknown>): void } } } }
}

export function LoginModal({ onClose, onLogin }: { onClose: () => void; onLogin: (user: User) => void }) {
  const googleButton = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [config, setConfig] = useState<{ clientId: string }>();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.authConfig().then(setConfig).catch(e => setError(e.message)); }, []);
  useEffect(() => {
    if (!config?.clientId || !googleButton.current) return;
    const draw = () => {
      if (!googleButton.current || !window.google) return;
      googleButton.current.replaceChildren();
      window.google.accounts.id.initialize({ client_id: config.clientId, callback: async ({ credential }) => {
        setBusy(true); setError('');
        try { onLogin(await api.googleLogin(credential)); } catch (e) { setError(e instanceof Error ? e.message : 'Đăng nhập Google thất bại'); } finally { setBusy(false); }
      } });
      window.google.accounts.id.renderButton(googleButton.current, { theme: 'outline', size: 'large', width: 330, text: 'continue_with' });
    };
    if (window.google) return draw();
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client'; script.async = true; script.onload = draw;
    document.head.appendChild(script);
  }, [config, onLogin]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError('');
    if (mode === 'register' && form.password !== form.confirm) return setError('Mật khẩu nhập lại không khớp');
    setBusy(true);
    try {
      const user = mode === 'register' ? await api.register(form.name, form.email, form.password) : await api.login(form.email, form.password);
      onLogin(user);
    } catch (e) { setError(e instanceof Error ? e.message : 'Không thể xác thực tài khoản'); } finally { setBusy(false); }
  };
  const switchMode = (next: 'login' | 'register') => { setMode(next); setError(''); setForm({ name: '', email: '', password: '', confirm: '' }); };
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <section className="login-modal account-auth-modal" role="dialog" aria-modal="true" aria-label="Tài khoản">
      <button className="close-button" onClick={onClose} aria-label="Đóng"><X size={20}/></button>
      <span className="brand-icon large"><BookOpen size={27}/></span>
      <h2>{mode === 'login' ? 'Chào mừng trở lại' : 'Tạo tài khoản BlueBook'}</h2>
      <p>{mode === 'login' ? 'Đăng nhập để mua sách và theo dõi đơn hàng của bạn.' : 'Đăng ký tài khoản để sử dụng giỏ hàng và thanh toán.'}</p>
      <div className="auth-tabs"><button className={mode === 'login' ? 'active' : ''} onClick={() => switchMode('login')}>Đăng nhập</button><button className={mode === 'register' ? 'active' : ''} onClick={() => switchMode('register')}>Đăng ký</button></div>
      <form className="local-auth-form" onSubmit={submit}>
        {mode === 'register' && <label>Họ và tên<input required minLength={2} maxLength={180} autoComplete="name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Nguyễn Văn A"/></label>}
        <label>Email<input required type="email" autoComplete="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="ban@example.com"/></label>
        <label>Mật khẩu<div className="password-input"><input required minLength={6} maxLength={72} type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="••••••••"/><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label="Hiện hoặc ẩn mật khẩu">{showPassword ? <EyeOff/> : <Eye/>}</button></div></label>
        {mode === 'register' && <><label>Nhập lại mật khẩu<input required minLength={6} maxLength={72} type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={form.confirm} onChange={e => setForm({ ...form, confirm: e.target.value })} placeholder="••••••••"/></label><div className="password-rules">Tối thiểu 6 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.</div></>}
        {error && <div className="form-error">{error}</div>}
        <button className="primary-button auth-submit" disabled={busy}>{busy ? 'Đang xử lý...' : mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</button>
      </form>
      <div className="admin-login"><div><span></span><b>DÀNH CHO QUẢN TRỊ VIÊN</b><span></span></div><p><ShieldCheck/> Chỉ tài khoản Google được cấp quyền mới có thể truy cập.</p>{config?.clientId ? <div className="google-button" ref={googleButton}/> : config && <div className="oauth-note">Chưa cấu hình Google Client ID.</div>}</div>
    </section>
  </div>;
}
