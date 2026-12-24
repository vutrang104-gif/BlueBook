import { useEffect, useId, useRef, useState } from 'react';
import { Action } from './Action';
import { Eye, EyeOff, X } from 'lucide-react';
import { api } from '../services/api';
import type { User } from '../types/app';
import { useModalLifecycle } from './useModalLifecycle';
import './login-version-a.css';

declare global {
  interface Window { google?: { accounts: { id: { initialize(options: { client_id: string; callback: (response: { credential: string }) => void }): void; renderButton(element: HTMLElement, options: Record<string, unknown>): void } } } }
}

export function LoginModal({ onClose, onLogin }: { onClose: () => void; onLogin: (user: User) => void }) {
  const fieldId = useId();
  const googleButton = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [config, setConfig] = useState<{ clientId: string }>();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [resetAccepted, setResetAccepted] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useModalLifecycle(dialog, onClose, { busy, initialFocus: 'input[type="email"]', fallbackFocus: '.site-header .account-button' });
  useEffect(() => { api.authConfig().then(setConfig).catch(() => undefined); }, []);
  useEffect(() => {
    if (!config?.clientId || !googleButton.current) return;
    const draw = () => {
      if (!googleButton.current || !window.google) return;
      googleButton.current.replaceChildren();
      window.google.accounts.id.initialize({ client_id: config.clientId, callback: async ({ credential }) => {
        setBusy(true); setError('');
        try { onLogin(await api.googleLogin(credential)); } catch (e) { setError(e instanceof Error ? e.message : 'Đăng nhập Google thất bại'); } finally { setBusy(false); }
      } });
      const width = Math.min(330, Math.max(200, googleButton.current.clientWidth));
      window.google.accounts.id.renderButton(googleButton.current, { theme: 'outline', size: 'large', width, text: 'continue_with' });
    };
    if (window.google) return draw();
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client'; script.async = true; script.onload = draw;
    document.head.appendChild(script);
  }, [config, mode, onLogin]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError('');
    if (mode === 'register' && form.password !== form.confirm) return setError('Mật khẩu nhập lại không khớp');
    setBusy(true);
    try {
      if (mode === 'reset') {
        const result = await api.requestPasswordReset(form.email);
        if (result.accepted) setResetAccepted(true);
        else setError('Chưa thể gửi yêu cầu đặt lại mật khẩu.');
        return;
      }
      const user = mode === 'register' ? await api.register(form.name, form.email, form.password) : await api.login(form.email, form.password);
      onLogin(user);
    } catch (e) { setError(e instanceof Error ? e.message : 'Không thể xác thực tài khoản'); } finally { setBusy(false); }
  };
  const switchMode = (next: typeof mode) => {
    setMode(next);
    setResetAccepted(false);
    setError('');
    setShowPassword(false);
    setForm(current => ({ ...current, password: '', confirm: '' }));
  };
  const confirmInvalid = mode === 'register' && error === 'Mật khẩu nhập lại không khớp';
  const heading = mode === 'login' ? 'Đăng nhập' : mode === 'register' ? 'Đăng ký' : resetAccepted ? 'Kiểm tra hộp thư' : 'Quên mật khẩu?';
  return <div className="modal-backdrop version-a-auth-backdrop" onMouseDown={event => {
    if (event.target === event.currentTarget && !busy) { event.preventDefault(); onClose(); }
  }}>
    <section ref={dialog} tabIndex={-1} className="version-a-auth" role="dialog" aria-modal="true" aria-labelledby={`${fieldId}-title`}>
      <button className="version-a-auth-close" onClick={onClose} aria-label="Đóng" disabled={busy}><X size={20}/></button>
      <img className="version-a-auth-mascot" src="/bluebook/version-a/account/mascot.png" alt=""/>
      <h2 id={`${fieldId}-title`}>{heading}</h2>
      {mode === 'reset' && <p>{resetAccepted ? `Nếu ${form.email} đã được đăng ký, hướng dẫn đặt lại mật khẩu sẽ được gửi đến hộp thư này.` : 'Nhập email đã dùng để đăng ký Bluebook.'}</p>}
      {resetAccepted && mode === 'reset' ? <button className="version-a-auth-submit version-a-reset-return" onClick={() => switchMode('login')}>Về đăng nhập</button> : <><form aria-describedby={error ? `${fieldId}-error` : undefined} onSubmit={submit}>
        {mode === 'register' && <label>Họ và tên<input required minLength={2} maxLength={180} autoComplete="name" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} placeholder="Tên của bạn"/></label>}
        <label>Email<input required type="email" autoComplete="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} placeholder="ten@example.com"/></label>
        {mode !== 'reset' && <div>
          <div className="version-a-auth-label">
            <label htmlFor={`${fieldId}-password`}>Mật khẩu</label>
            {mode === 'login' && <button type="button" disabled={busy} onClick={() => switchMode('reset')}>Quên mật khẩu?</button>}
          </div>
          <div className="version-a-auth-password">
            <input id={`${fieldId}-password`} required minLength={6} maxLength={72} type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password}
              onChange={event => setForm({ ...form, password: event.target.value })} placeholder="Nhập mật khẩu"/>
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
          </div>
        </div>}
        {mode === 'register' && <label>Xác nhận mật khẩu<input required minLength={6} maxLength={72}
          type={showPassword ? 'text' : 'password'} autoComplete="new-password" aria-invalid={confirmInvalid || undefined}
          value={form.confirm} onChange={event => setForm({ ...form, confirm: event.target.value })} placeholder="Nhập lại mật khẩu"/></label>}
        {error && <div id={`${fieldId}-error`} data-field-error="" className="form-error" role="alert">{error}</div>}
        <Action type="submit" className="version-a-auth-submit" loading={busy} loadingLabel="Đang xử lý…">
          {mode === 'reset' ? 'Gửi hướng dẫn' : heading} <span aria-hidden="true">→</span>
        </Action>
      </form>
      <div className="version-a-auth-switch">
        {mode === 'login' ? <>Chưa có tài khoản? <button type="button" disabled={busy} onClick={() => switchMode('register')}>Đăng ký</button></> :
          <>{mode === 'register' && 'Đã có tài khoản? '}<button type="button" disabled={busy} onClick={() => switchMode('login')}>{mode === 'reset' ? 'Về đăng nhập' : 'Đăng nhập'}</button></>}
      </div>
      {config?.clientId && mode !== 'reset' && <div className="version-a-auth-google" ref={googleButton}/>}</>}
    </section>
  </div>;
}
