import { Bell, BellRing } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { request } from '../../services/api';
import type { User } from '../../types/app';
import type { Book } from '../../types/book';
type Reminder = {
    subscribed: boolean;
    upcoming: boolean;
    releaseAt: string | null;
};
export function ReleaseReminder({ book, user, onLogin, variant = 'detail' }: {
    book: Pick<Book, 'id' | 'release_at'>;
    user: User | null;
    onLogin: () => void;
    variant?: 'detail' | 'cinematic';
}) {
    const generation = useRef(0), pending = useRef(false);
    const [state, setState] = useState<{
        owner: number;
        bookId: number;
        value: Reminder;
    } | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => { let active = true; generation.current++; pending.current = false; setBusy(false); setState(null); setError(''); if (user?.role !== 'customer')
        return () => { generation.current++; }; setBusy(true); request<Reminder>(`/api/books/${book.id}/release-reminder`).then(value => { if (active)
        setState({ owner: user.id, bookId: book.id, value }); }).catch(() => { if (active)
        setError('Không thể tải trạng thái nhắc mở bán.'); }).finally(() => { if (active)
        setBusy(false); }); return () => { active = false; generation.current++; }; }, [book.id, user?.id, user?.role]);
    const current = state?.owner === user?.id && state?.bookId === book.id ? state.value : null;
    const toggle = async () => { if (!user)
        return onLogin(); if (busy || pending.current || !current)
        return; const requestGeneration = generation.current; pending.current = true; setBusy(true); setError(''); try {
        const value = await request<Reminder>(`/api/books/${book.id}/release-reminder`, { method: current.subscribed ? 'DELETE' : 'POST' });
        if (requestGeneration !== generation.current) return;
        setState({ owner: user.id, bookId: book.id, value });
    }
    catch (cause) {
        if (requestGeneration === generation.current) setError(cause instanceof Error ? cause.message : 'Không thể lưu nhắc mở bán.');
    }
    finally {
        if (requestGeneration === generation.current) { pending.current = false; setBusy(false); }
    } };
    return <div className={`release-reminder${variant === 'cinematic' ? ' cinematic-reminder' : ''}`}>
        {variant === 'detail' && <p><strong>Sắp mở bán</strong>{book.release_at && <span> · {new Date(book.release_at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'medium', timeStyle: 'short' })} (giờ Việt Nam)</span>}</p>}
        <button className={variant === 'cinematic' ? 'cinematic-primary' : 'primary-button'} disabled={busy || Boolean(user && !current) || current?.upcoming === false} aria-pressed={Boolean(current?.subscribed)} title={current?.subscribed ? 'Hủy nhắc mở bán' : undefined} onClick={() => void toggle()}>{current?.subscribed ? <BellRing size={17}/> : <Bell size={17}/>} {busy ? 'Đang xử lý…' : current?.subscribed ? variant === 'cinematic' ? '✓ Đã bật nhắc nhở' : 'Đã bật nhắc mở bán · Hủy nhắc' : 'Nhắc tôi khi mở bán'}</button>
        {error && <p role="alert">{error} <button onClick={() => window.location.reload()}>Thử lại</button></p>}
    </div>;
}
