import { Bell, BookOpen, CreditCard, Package, RotateCcw, TicketPercent, X } from 'lucide-react';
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
        return; mutations.current++; sync(result.unreadCount); if (/^\/(orders|books|account|vouchers)([/?]|$)/.test(item.targetUrl))
        navigate(item.targetUrl); };
    const readAll = async () => { mutations.current++; const result = await request<{
        unreadCount: number;
    }>('/api/notifications/read-all', { method: 'PATCH' }); mutations.current++; sync(result.unreadCount); };
    return <Context.Provider value={{ count: snapshot.owner === owner ? snapshot.count : null, sync, revision, read, readAll }}>{children}</Context.Provider>;
}
const PAGE_SIZE = 5;
const CATEGORIES = [
    ['', 'Tất cả'],
    ['ORDER', 'Đơn hàng'],
    ['PAYMENT', 'Thanh toán và hoàn tiền'],
    ['PRODUCT', 'Sách ra mắt'],
    ['PROMOTION', 'Khuyến mãi'],
    ['unread', 'Chưa đọc'],
] as const;

function relative(value: string) {
    const seconds = Math.max(0, (Date.now() - Date.parse(value)) / 1000);
    if (seconds < 60) return 'Vừa xong';
    if (seconds < 3600) return `${Math.floor(seconds / 60)} phút trước`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} giờ trước`;
    if (seconds < 172800) return 'Hôm qua';
    return new Date(value).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

function Rows({ items, onRead, busy }: {
    items: Notice[];
    onRead: (item: Notice) => void;
    busy: boolean;
}) {
    return <div className="notification-rows">{items.map(item => {
        const Icon = item.type === 'REFUND_COMPLETED' ? RotateCcw : item.category === 'ORDER' ? Package : item.category === 'PAYMENT' ? CreditCard : item.category === 'PROMOTION' ? TicketPercent : BookOpen;
        return <button disabled={busy} key={item.id} className="notification-row" data-unread={!item.isRead}
            onClick={() => onRead(item)}>
            <span className="notification-symbol" data-category={item.category}><Icon size={25} aria-hidden="true"/></span>
            <span className="notification-copy"><strong>{item.title}</strong><span>{item.message}</span></span>
            <time dateTime={item.createdAt} title={new Date(item.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}>{relative(item.createdAt)}</time>
            {!item.isRead && <span className="notification-dot" aria-label="Chưa đọc"/>}
        </button>;
    })}</div>;
}

function listPath(category: string, page = 1) {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (page > 1) params.set('page', String(page));
    return `/notifications${params.size ? `?${params}` : ''}`;
}

function NoticeList({ category = '', page = 1, compact = false, close }: {
    category?: string;
    page?: number;
    compact?: boolean;
    close?: () => void;
}) {
    const { user } = useStore();
    const { sync, revision, count, read, readAll } = useContext(Context);
    const navigate = useNavigate();
    const [data, setData] = useState<NoticePage | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [retry, setRetry] = useState(0);
    const reload = () => setRetry(current => current + 1);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError('');
        setData(null);
        const version = revision();
        const params = new URLSearchParams({ limit: String(compact ? 3 : PAGE_SIZE), page: String(page) });
        if (category === 'unread') params.set('unread', 'true');
        else if (category) params.set('category', category);

        request<NoticePage>(`/api/notifications?${params}`).then(result => {
            if (!active) return;
            const lastPage = Math.max(1, Math.ceil(result.total / result.limit));
            if (page > lastPage) {
                navigate(listPath(category, lastPage), { replace: true });
                return;
            }
            setData(result);
            sync(result.unreadCount, version);
        }).catch(() => {
            if (active) setError('Chưa tải được thông báo');
        }).finally(() => {
            if (active) setLoading(false);
        });
        return () => { active = false; };
    }, [compact, category, page, retry, user?.id, sync, revision, navigate]);

    const action = async (item?: Notice) => {
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            if (item) await read(item);
            else await readAll();

            if (category === 'unread') reload();
            else setData(current => current && {
                ...current,
                items: current.items.map(row => !item || row.id === item.id ? { ...row, isRead: true } : row),
            });
        } catch {
            setError('Không thể cập nhật thông báo. Vui lòng thử lại.');
        } finally {
            setBusy(false);
        }
    };

    const lastPage = data ? Math.ceil(data.total / data.limit) : 0;
    return <>
        <div className="notification-heading">
            {compact ? <h2>Thông báo</h2> : <h1>Thông báo</h1>}
            <div className="notification-actions">
                {(compact || count !== 0) && <button className="notification-mark-all" disabled={busy || loading || !count} onClick={() => void action()}>
                    {compact ? 'Đọc tất cả' : 'Đánh dấu tất cả đã đọc'}
                </button>}
                {close && <button className="notification-close" aria-label="Đóng thông báo" onClick={close}><X size={19}/></button>}
            </div>
        </div>
        {!compact && <nav className="notification-tabs" aria-label="Loại thông báo">
            {CATEGORIES.map(([value, label]) => <Link key={value} aria-current={category === value ? 'page' : undefined} to={listPath(value)}>
                {label}{value === 'unread' && count !== null ? ` (${count})` : ''}
            </Link>)}
        </nav>}
        {error && <div className={data ? 'notification-error' : 'notification-empty notification-error'} role="alert">
            <strong>{error}</strong>
            <button className={data ? undefined : 'notification-footer'} onClick={reload}>Thử lại</button>
        </div>}
        {loading ? <div className="notification-loading" role="status" aria-label="Đang tải thông báo">
            {Array.from({ length: compact ? 3 : 4 }, (_, index) => <div key={index}>
                <i/><span><i/><i/></span>
            </div>)}
        </div> : data?.items.length ? <Rows items={data.items} busy={busy} onRead={item => void action(item)}/>
            : data && <div className="notification-empty">
                <strong>{category === 'unread' ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo'}</strong>
                {!compact && <Link className="notification-footer" to="/">Về cửa hàng</Link>}
            </div>}
        {compact && <Link className="notification-footer" to="/notifications">Xem tất cả thông báo</Link>}
        {!compact && lastPage > 1 && <nav className="notification-pagination" data-last-page={page === lastPage} aria-label="Phân trang thông báo">
            {page > 1 && <Link to={listPath(category, page - 1)}>← Trang trước</Link>}
            <span>Trang {page} / {lastPage}</span>
            {page < lastPage && <Link to={listPath(category, page + 1)}>Trang sau →</Link>}
        </nav>}
    </>;
}

export function NotificationBell() {
    const [open, setOpen] = useState(false);
    const { count } = useContext(Context);
    const panel = useRef<HTMLElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const location = useLocation();
    const close = useCallback(() => {
        setOpen(false);
        trigger.current?.focus();
    }, []);

    useEffect(() => { setOpen(false); }, [location.key]);
    useEffect(() => {
        if (!open) return;
        const outside = (event: PointerEvent) => {
            const target = event.target as Node;
            if (!trigger.current?.contains(target) && !panel.current?.contains(target)) setOpen(false);
        };
        const key = (event: KeyboardEvent) => {
            if (event.key === 'Escape') close();
            if (event.key !== 'Tab') return;
            const controls = panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href]');
            if (!controls?.length) return;
            const first = controls[0];
            const last = controls[controls.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        const position = () => {
            const anchor = trigger.current?.getBoundingClientRect();
            if (!panel.current || !anchor) return;
            panel.current.style.top = `${anchor.bottom + 19}px`;
            panel.current.style.right = `${Math.max(12, window.innerWidth - anchor.right)}px`;
        };
        position();
        panel.current?.querySelector<HTMLElement>('.notification-close')?.focus({ preventScroll: true });
        document.addEventListener('pointerdown', outside, true);
        document.addEventListener('keydown', key);
        window.addEventListener('resize', position);
        window.addEventListener('scroll', position);
        return () => {
            document.removeEventListener('pointerdown', outside, true);
            document.removeEventListener('keydown', key);
            window.removeEventListener('resize', position);
            window.removeEventListener('scroll', position);
        };
    }, [open, close]);

    return <div className="notification-bell">
        <button className="icon-button" ref={trigger} aria-label={`Thông báo${count ? `, ${count} chưa đọc` : ''}`}
            aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? 'notification-popover' : undefined}
            onClick={() => setOpen(value => !value)}>
            <Bell size={24} aria-hidden="true"/>
            {!!count && <span className="notification-badge" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
        </button>
        {open && createPortal(<section ref={panel} id="notification-popover" className="notification-panel" role="dialog" aria-label="Thông báo">
            <NoticeList compact close={close}/>
        </section>, document.body)}
    </div>;
}

export function NotificationsPage() {
    const { user } = useStore();
    const location = useLocation();
    const params = new URLSearchParams(location.search);
    const filter = params.get('category') || '';
    const category = CATEGORIES.some(([value]) => value === filter) ? filter : '';
    const page = Math.floor(Math.max(1, Math.min(100000, Number(params.get('page')) || 1)));
    return <main className="notifications-page">
        <NoticeList key={`${user?.id}:${category}:${page}`} category={category} page={page}/>
    </main>;
}
