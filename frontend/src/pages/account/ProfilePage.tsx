import { Camera, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useStore } from '../../features/store/StoreContext';
import { api } from '../../services/api';
import type { AccountProfile } from '../../types/app';

export function ProfilePage() {
  const { refreshSession } = useStore();
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { api.accountProfile().then(data => { setProfile(data); setName(data.name); }).catch(reason => setError(reason instanceof Error ? reason.message : 'Không tải được hồ sơ')); }, []);
  const save = async (event: React.FormEvent) => { event.preventDefault(); setBusy(true); setError(''); setMessage(''); try { const data = await api.updateProfile(name.trim()); setProfile(data); await refreshSession(); setMessage('Đã cập nhật thông tin.'); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể cập nhật'); } finally { setBusy(false); } };
  const upload = async (file?: File) => { if (!file) return; setBusy(true); setError(''); try { const data = await api.uploadAvatar(file); setProfile(data); await refreshSession(); setMessage('Đã cập nhật ảnh đại diện.'); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể tải ảnh'); } finally { setBusy(false); } };
  if (!profile) return <div className="notice">{error || 'Đang tải hồ sơ…'}</div>;
  return <><div className="account-section-heading"><h2>Thông tin cá nhân</h2></div><div className="profile-editor"><div className="profile-avatar"><div>{profile.avatarUrl ? <img src={profile.avatarUrl} alt="Ảnh đại diện"/> : <UserRound/>}</div><label><Camera/>Thay ảnh<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={event => void upload(event.target.files?.[0])}/></label></div><form className="account-form profile-form" onSubmit={save}><label>Họ và tên<input required minLength={2} maxLength={180} value={name} onChange={event => setName(event.target.value)}/></label><div className="profile-readonly"><span>Email</span><strong>{profile.email}</strong><small>Không thể thay đổi.</small></div><div className="profile-readonly"><span>Phương thức đăng nhập</span><strong>{profile.authProvider === 'google' ? 'Google' : 'Email và mật khẩu'}</strong></div>{error && <div className="form-error">{error}</div>}{message && <div className="form-success">{message}</div>}<button className="primary-button" disabled={busy}>{busy ? 'Đang lưu...' : 'Lưu thay đổi'}</button></form></div></>;
}
