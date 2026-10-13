import { useState } from 'react';
import type { Book } from '../../types/book';
import { request } from '../../services/api';
import { Modal } from './Common';
function localDate(value?: string | null) { if (!value)
    return ''; const parts = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(value)); return parts.replace(' ', 'T'); }
export function ReleaseSchedule({ book, onClose, onSaved }: {
    book: Book;
    onClose: () => void;
    onSaved: () => void;
}) {
    const [status, setStatus] = useState(book.release_status || 'on_sale');
    const [date, setDate] = useState(localDate(book.release_at));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const save = async (event: React.FormEvent) => { event.preventDefault(); setBusy(true); setError(''); try {
        await request(`/api/admin/books/${book.id}/release-schedule`, { method: 'PATCH', body: JSON.stringify({ releaseStatus: status, ...(status === 'scheduled' ? { releaseAt: `${date}:00+07:00` } : {}) }) });
        onSaved();
        onClose();
    }
    catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Không thể lưu lịch mở bán');
    }
    finally {
        setBusy(false);
    } };
    return <Modal title="Lịch mở bán" onClose={onClose} busy={busy}><form onSubmit={save}><p>{book.title}</p><label>Trạng thái<select disabled={busy} value={status} onChange={event => setStatus(event.target.value as typeof status)}><option value="on_sale">Đang bán</option><option value="scheduled">Sắp mở bán</option><option value="cancelled">Hủy ra mắt</option></select></label>{status === 'scheduled' && <label>Thời gian mở bán (giờ Việt Nam, UTC+7)<input type="datetime-local" required disabled={busy} value={date} onChange={event => setDate(event.target.value)}/></label>}<p>Đổi lịch giữ nguyên người đã đăng ký nhắc. Sách cần được xuất bản và có tồn kho để gửi thông báo mở bán.</p>{error && <p role="alert">{error}</p>}<button type="submit" className="bo-button bo-primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu lịch mở bán'}</button></form></Modal>;
}
