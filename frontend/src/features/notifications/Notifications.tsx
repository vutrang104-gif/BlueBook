import { Bell, BookOpen, CreditCard, Package, RotateCcw, X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { request } from '../../services/api';
import './notifications.css';
type Notice = {
    id: string;
    category: string;
    type: string;
    title: string;
    message: string;
    targetUrl: string;
    isRead: boolean;
    createdAt: string;
};
type NoticePage = {
    items: Notice[];
    total: number;
    unreadCount: number;
    page: number;
    limit: number;
};
const Context = createContext<{
    count: number | null;
    sync: (count: number, version?: number) => void;
    revision: () => number;
    read: (item: Notice) => Promise<void>;
    readAll: () => Promise<void>;
}>({ count: null, sync: () => { }, revision: () => 0, read: async () => { }, readAll: async () => { } });
export function NotificationsProvider({ children }: {
    children: ReactNode;
}) {
    const { user, authReady } = useStore();
    const owner = authReady && user?.role === 'customer' ? user.id : null;
    const mutations = useRef(0);
    const revision = useCallback(() => mutations.current, []);
    const identity = useRef(owner);
    identity.current = owner;
    const [snapshot, setSnapshot] = useState<{
        owner: number | null;
        count: number | null;
    }>({ owner: null, count: null });
    const location = useLocation();
    const navigate = useNavigate();
    const sync = useCallback((count: number, version?: number) => { if (owner !== null && identity.current === owner && (version === undefined || version === mutations.current))
        setSnapshot({ owner, count }); }, [owner]);
    useEffect(() => { if (owner === null)
        return; let active = true; const refresh = () => { const version = mutations.current; request<{
        unreadCount: number;
    }>('/api/notifications/unread-count').then(data => { if (active)
        sync(data.unreadCount, version); }).catch(() => { }); }; refresh(); const timer = setInterval(refresh, 90000); window.addEventListener('focus', refresh); return () => { active = false; clearInterval(timer); window.removeEventListener('focus', refresh); }; }, [owner, location.pathname, sync]);
    const read = async (item: Notice) => { mutations.current++; const result = await request<{
        unreadCount: number;
    }>(`/api/notifications/${item.id}/read`, { method: 'PATCH' }); if (identity.current !== owner)
        return; mutations.current++; sync(result.unreadCount); if (/^\/(orders|books|account)([/?]|$)/.test(item.targetUrl))
        navigate(item.targetUrl); };
    const readAll = async () => { mutations.current++; const result = await request<{
        unreadCount: number;
    }>('/api/notifications/read-all', { method: 'PATCH' }); mutations.current++; sync(result.unreadCount); };
    return <Context.Provider value={{ count: snapshot.owner === owner ? snapshot.count : null, sync, revision, read, readAll }}>{children}</Context.Provider>;
}
function relative(value: string) { const seconds = Math.max(0, (Date.now() - Date.parse(value)) / 1000); return seconds < 60 ? 'Vừa xong' : seconds < 3600 ? `${Math.floor(seconds / 60)} phút trước` : seconds < 86400 ? `${Math.floor(seconds / 3600)} giờ trước` : seconds < 172800 ? 'Hôm qua' : new Date(value).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }); }
function Rows({ items, onRead, busy }: {
    items: Notice[];
    onRead: (item: Notice) => void;
    busy: boolean;
}) { return <div className="notification-rows">{items.map(item => { const Icon = item.type === 'REFUND_COMPLETED' ? RotateCcw : item.category === 'ORDER' ? Package : item.category === 'PAYMENT' ? CreditCard : BookOpen; return <button disabled={busy} key={item.id} className={`notification-row ${item.isRead ? '' : 'unread'}`} onClick={() => onRead(item)}><span className="notification-symbol"><Icon size={20}/></span><span className="notification-copy"><strong>{item.title}</strong><span>{item.message}</span><time dateTime={item.createdAt} title={new Date(item.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}>{relative(item.createdAt)}</time></span>{!item.isRead && <i aria-label="Chưa đọc"/>}</button>; })}</div>; }
function Empty() { return <div className="notification-empty"><Bell size={30}/><strong>Chưa có thông báo</strong><p>Khi có cập nhật quan trọng, BlueBook sẽ báo cho bạn tại đây.</p></div>; }
function Loading() { return <div className="notification-loading" role="status" aria-label="Đang tải thông báo">{[1, 2, 3].map(i => <div key={i}/>)}</div>; }
function useList(limit: number, category = '', page = 1) {
    const { user } = useStore();
    const { sync, revision } = useContext(Context);
    const [data, setData] = useState<NoticePage | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);
    useEffect(() => { let active = true; setLoading(true); setError(''); setData(null); const version = revision(); request<NoticePage>(`/api/notifications?limit=${limit}&page=${page}${category ? `&category=${category}` : ''}`).then(result => { if (active) {
        setData(result);
        sync(result.unreadCount, version);
    } }).catch(() => { if (active)
        setError('Không thể tải thông báo.'); }).finally(() => { if (active)
        setLoading(false); }); return () => { active = false; }; }, [limit, category, page, retry, user?.id, sync, revision]);
    return { data, setData, loading, error, setError, reload: () => setRetry(i => i + 1) };
}
function NoticeList({ limit, category, page, filters }: {
    limit: number;
    category?: string;
    page?: number;
    filters?: ReactNode;
}) {
    const state = useList(limit, category, page);
    const { read, readAll, count } = useContext(Context);
    const [busy, setBusy] = useState(false);
    const action = async (item?: Notice) => { if (busy)
        return; setBusy(true); try {
        if (item) {
            await read(item);
            state.setData(current => current ? { ...current, items: current.items.map(row => row.id === item.id ? { ...row, isRead: true } : row) } : null);
        }
        else {
            await readAll();
            state.setData(current => current ? { ...current, items: current.items.map(row => ({ ...row, isRead: true })) } : null);
        }
    }
    catch {
        state.setError('Không thể cập nhật thông báo. Vui lòng thử lại.');
    }
    finally {
        setBusy(false);
    } };
    const body = <>{state.error && <div className="notification-error" role="alert">{state.error} <button onClick={state.reload}>Thử lại</button></div>}{state.loading ? <Loading /> : state.data?.items.length ? <Rows items={state.data.items} busy={busy} onRead={item => void action(item)}/> : !state.error ? <Empty /> : null}{limit === 20 && state.data && <div className="notification-pagination"><span>{state.data.total} thông báo</span>{state.data.total > state.data.limit && <><Link to={`?page=${Math.max(1, (page || 1) - 1)}${category ? `&category=${category}` : ''}`} aria-disabled={(page || 1) === 1} onClick={event => { if ((page || 1) === 1)
        event.preventDefault(); }}>Trước</Link><span>Trang {page || 1}</span><Link to={`?page=${(page || 1) + 1}${category ? `&category=${category}` : ''}`} aria-disabled={(page || 1) * 20 >= (state.data?.total || 0)} onClick={event => { if ((page || 1) * 20 >= (state.data?.total || 0))
        event.preventDefault(); }}>Sau</Link></>}</div>}</>;
    const markAll = <button disabled={busy || state.loading || !count} onClick={() => void action()}>Đánh dấu tất cả đã đọc</button>;
    return limit === 20 ? <><div className="notification-page-controls">{filters}<div className="notification-toolbar">{markAll}</div></div><section className="notification-page-card">{body}</section></> : <><div className="notification-toolbar"><span className="notification-unread-summary">{count === null ? 'Thông báo mới' : `${count} chưa đọc`}</span>{markAll}</div>{body}</>;
}
export function NotificationBell() {
    const [open, setOpen] = useState(false);
    const { count } = useContext(Context);
    const root = useRef<HTMLDivElement>(null);
    const panel = useRef<HTMLElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const location = useLocation();
    useEffect(() => { setOpen(false); }, [location.key]);
    useEffect(() => { if (!open)
        return; const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node) && !panel.current?.contains(e.target as Node))
        setOpen(false); }; const key = (e: KeyboardEvent) => { if (e.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
    } if (e.key === 'Tab' && root.current) {
        const nodes = [trigger.current!, ...Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href]') || [])];
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last?.focus();
        }
        else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first?.focus();
        }
    } }; document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', key); panel.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus(); return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', key); }; }, [open]);
    return <div className="notification-bell" ref={root}><button className="icon-button" ref={trigger} aria-label={`Thông báo${count ? `, ${count} chưa đọc` : ''}`} aria-expanded={open} aria-controls="notification-popover" onClick={() => setOpen(v => !v)}><Bell size={20}/>{count !== null && count > 0 && <span className="notification-badge">{count > 9 ? '9+' : count}</span>}</button>{open && createPortal(<section ref={panel} style={{ top: (root.current?.getBoundingClientRect().bottom || 72) + 16, right: window.innerWidth <= 600 ? 12 : Math.max(12, window.innerWidth - (root.current?.getBoundingClientRect().right || window.innerWidth) + 12) }} id="notification-popover" className="notification-panel" role="dialog" aria-label="Thông báo"><div className="notification-heading"><h2>Thông báo</h2><button aria-label="Đóng thông báo" onClick={() => { setOpen(false); trigger.current?.focus(); }}><X size={18}/></button></div><NoticeList limit={6}/><Link className="notification-footer" to="/notifications">Xem tất cả thông báo →</Link></section>, document.body)}</div>;
}
export function NotificationsPage() { const { user } = useStore(); const location = useLocation(); const params = new URLSearchParams(location.search); const category = ['ORDER', 'PAYMENT', 'PRODUCT'].includes(params.get('category') || '') ? params.get('category')! : ''; const page = Math.max(1, Math.min(100000, Number(params.get('page')) || 1)); return <main className="notifications-page wrap"><h1>Thông báo</h1><p>Cập nhật về đơn hàng, thanh toán và sách bạn đang chờ.</p><NoticeList key={user?.id} limit={20} category={category} page={Math.floor(page)} filters={<nav className="notification-tabs" aria-label="Loại thông báo">{[['', 'Tất cả'], ['ORDER', 'Đơn hàng'], ['PAYMENT', 'Thanh toán & hoàn tiền'], ['PRODUCT', 'Ra mắt']].map(([value, label]) => <Link key={value} aria-current={category === value ? 'page' : undefined} to={`?category=${value}`}>{label}</Link>)}</nav>}/></main>; }
