import { Bell, BellRing } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { request } from '../../services/api';
import { useToast } from '../../components/Toast';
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
    variant?: 'detail' | 'cinematic' | 'card' | 'hero';
}) {
    const toast = useToast();
    const generation = useRef(0), pending = useRef(false);
    const [state, setState] = useState<{
        owner: number;
        bookId: number;
        value: Reminder;
    } | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const source = useRef(Symbol());
    useEffect(() => {
        let active = true; const requestGeneration = ++generation.current;
        pending.current = false; setBusy(false); setState(null); setError('');
        if (user?.role !== 'customer') return () => { generation.current++; };
        const sync = (event: Event) => {
            const detail = (event as CustomEvent<{owner:number;bookId:number;value:Reminder;source:symbol}>).detail;
            if (detail.owner !== user.id || detail.bookId !== book.id || detail.source === source.current || pending.current) return;
            generation.current++; setState({ owner:user.id,bookId:book.id,value:detail.value }); setBusy(false); setError('');
        };
        window.addEventListener('bluebook-release-reminder',sync);
        setBusy(true);
        const currentRequest = () => active && generation.current === requestGeneration;
        request<Reminder>(`/api/books/${book.id}/release-reminder`).then(value => {
            if (currentRequest()) setState({ owner:user.id,bookId:book.id,value });
        }).catch(() => { if (currentRequest()) setError('Không thể tải trạng thái nhắc mở bán.'); })
            .finally(() => { if (currentRequest()) setBusy(false); });
        return () => { active=false; generation.current++; window.removeEventListener('bluebook-release-reminder',sync); };
    }, [book.id,user?.id,user?.role]);
    const current = state?.owner === user?.id && state?.bookId === book.id ? state.value : null;
    const toggle = async () => { if (!user)
        return onLogin(); if (busy || pending.current || !current)
        return; const requestGeneration = generation.current; pending.current = true; setBusy(true); setError(''); try {
        const value = await request<Reminder>(`/api/books/${book.id}/release-reminder`, { method: current.subscribed ? 'DELETE' : 'POST' });
        if (requestGeneration !== generation.current) return;
        setState({ owner: user.id, bookId: book.id, value });
        if (value.subscribed) toast.success('Đã bật nhắc khi sách mở bán.');
        else toast.info('Đã tắt nhắc nhở.');
        window.dispatchEvent(new CustomEvent('bluebook-release-reminder',{detail:{owner:user.id,bookId:book.id,value,source:source.current}}));
    }
    catch (cause) {
        if (requestGeneration === generation.current) {
            const msg = cause instanceof Error ? cause.message : 'Không thể lưu nhắc mở bán.';
            setError(msg);
            toast.error(msg);
        }
    }
    finally {
        if (requestGeneration === generation.current) { pending.current = false; setBusy(false); }
    } };
    const date = book.release_at ? new Date(book.release_at).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:variant==='card'?undefined:'numeric'}) : '';
    const label = current?.subscribed ? variant === 'detail' ? 'Hủy nhắc lịch' : variant === 'cinematic' ? '✓ Đã bật nhắc nhở' : 'Đã đăng ký nhận tin'
        : variant === 'card' || variant === 'hero' ? `Nhắc tôi${date ? ` · ${date}` : ''}` : 'Nhắc tôi khi mở bán';
    return <div className={`release-reminder release-reminder-${variant}${variant === 'cinematic' ? ' cinematic-reminder' : ''}`}>
        <button className={variant === 'cinematic' ? 'cinematic-primary' : 'version-a-release-button'} disabled={busy || Boolean(user && !current) || current?.upcoming === false} aria-pressed={Boolean(current?.subscribed)} title={current?.subscribed ? 'Hủy nhắc mở bán' : undefined} onClick={() => void toggle()}>{variant==='cinematic' && (current?.subscribed ? <BellRing size={17}/> : <Bell size={17}/>)} {busy ? 'Đang xử lý…' : current?.upcoming === false ? 'Sách đã mở bán' : label}</button>
        {variant === 'detail' && <span>{current?.subscribed ? 'Đã đăng ký nhận tin' : 'Nhận tin qua thông báo'}</span>}
        {error && <p role="alert">{error} <button onClick={() => window.location.reload()}>Thử lại</button></p>}
    </div>;
}
