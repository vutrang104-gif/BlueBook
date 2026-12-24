import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Action } from '../components/Action';
import { api } from '../services/api';
import { useStore } from '../features/store/StoreContext';

export function PasswordResetPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { setLoginOpen, refreshSession } = useStore();
  const [token] = useState(() => new URLSearchParams(location.hash.slice(1)).get('token') ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const valid = /^[A-Za-z0-9_-]{43}$/.test(token);

  useEffect(() => { if (location.hash) navigate('/reset-password', { replace: true }); }, [location.hash, navigate]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError('');
    if (password !== confirm) { setError('Mật khẩu nhập lại không khớp'); return; }
    setBusy(true);
    try {
      const result = await api.completePasswordReset(token, password);
      if (result.success) { setComplete(true); setPassword(''); setConfirm(''); await refreshSession(); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể đặt lại mật khẩu.'); }
    finally { setBusy(false); }
  };
  const returnToLogin = () => { navigate('/'); setLoginOpen(true); };

  return <main className="version-a-reset-page"><section className="version-a-auth">
    <img className="version-a-auth-mascot" src="/bluebook/version-a/account/mascot.png" alt=""/>
    <h2>{complete ? 'Đã đặt lại mật khẩu' : 'Đặt lại mật khẩu'}</h2>
    {complete ? <p role="status">Mật khẩu của bạn đã được cập nhật. Vui lòng đăng nhập lại.</p> : !valid ? <p role="alert">Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.</p> : <form onSubmit={submit}>
      <label>Mật khẩu mới<input type="password" autoComplete="new-password" required minLength={6} maxLength={72} value={password} onChange={event=>setPassword(event.target.value)}/></label>
      <label>Nhập lại mật khẩu<input type="password" autoComplete="new-password" required minLength={6} maxLength={72} value={confirm} onChange={event=>setConfirm(event.target.value)}/></label>
      {error && <p role="alert" className="form-error">{error}</p>}
      <Action type="submit" className="version-a-auth-submit" loading={busy}>Đặt lại mật khẩu</Action>
    </form>}
    <button className="version-a-auth-submit version-a-reset-return" onClick={returnToLogin} disabled={busy}>Về đăng nhập</button>
  </section></main>;
}
