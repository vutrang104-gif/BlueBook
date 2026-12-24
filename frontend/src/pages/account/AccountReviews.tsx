import { PackageCheck } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Stars } from '../../components/Reviews';
import { useToast } from '../../components/Toast';
import { OrderThumbnail } from '../../components/books/BookArtwork';
import { api } from '../../services/api';
import type { Order, Review } from '../../types/app';
import './account-orders-version-a.css';

const PAGE_SIZE = 3;
const ratingLabels = ['Chọn số sao', 'Không thích', 'Chưa hài lòng', 'Bình thường', 'Yêu thích', 'Rất thích'];

function ReviewEditor({ bookId, review, onSaved, onCancel, onBusy }: {
  bookId: number;
  review?: Review;
  onSaved: (review: Review) => void;
  onCancel: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const toast = useToast();
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [comment, setComment] = useState(review?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !rating || (review && !review.canEdit)) return;
    setBusy(true);
    onBusy(true);
    setError('');
    try {
      const saved = review ? await api.updateReview(review.id, rating, comment) : await api.createReview(bookId, rating, comment);
      onSaved(saved);
      toast.success(review ? 'Đã cập nhật đánh giá.' : 'Đã gửi đánh giá.');
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Không thể lưu đánh giá.';
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
      onBusy(false);
    }
  };

  return <form className="version-a-review-editor" onSubmit={submit}>
    <p>{review ? 'Chỉnh sửa đánh giá' : 'Bạn thấy cuốn sách thế nào?'}</p>
    <div className="version-a-review-score"><Stars value={rating} input={!busy} onChange={setRating}/><b>{ratingLabels[rating]}</b></div>
    <label>Nhận xét (không bắt buộc)
      <span><textarea disabled={busy} maxLength={1000} value={comment} onChange={event => setComment(event.target.value)}
        placeholder="Chia sẻ cảm nhận của bạn..."/><small>{comment.length} / 1.000</small></span>
    </label>
    <p>{review ? 'Bạn còn một lần chỉnh sửa.' : 'Bạn có thể sửa một lần sau khi gửi.'}</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="version-a-review-actions">
      {review && <button type="button" onClick={onCancel} disabled={busy}>Hủy</button>}
      <button className="version-a-order-primary" disabled={busy || !rating}>
        {busy ? 'Đang lưu…' : review ? 'Lưu thay đổi' : 'Gửi đánh giá'}
      </button>
    </div>
  </form>;
}

export function AccountReviews({ order, initialBookId, onClose, onChanged }: {
  order: Order;
  initialBookId?: number;
  onClose: () => void;
  onChanged: () => void;
}) {
  const books = useMemo(() => Array.from(new Map(order.items.filter(item => item.bookId !== null).map(item => [item.bookId!, item])).values()), [order.items]);
  const [active, setActive] = useState(() => books.find(item => item.bookId === initialBookId)?.bookId ?? books.find(item => !item.review)?.bookId ?? books[0]?.bookId);
  const [page, setPage] = useState(() => Math.max(1, Math.floor(books.findIndex(item => item.bookId === active) / PAGE_SIZE) + 1));
  const [reviews, setReviews] = useState(() => new Map(books.filter(item => item.review).map(item => [item.bookId!, item.review!])));
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const selected = books.find(item => item.bookId === active);
  const review = active != null ? reviews.get(active) : undefined;
  const start = (page - 1) * PAGE_SIZE;
  const lastPage = Math.ceil(books.length / PAGE_SIZE);

  const select = (bookId: number) => {
    setActive(bookId);
    setEditing(false);
    setMessage('');
  };
  const changePage = (next: number) => {
    setPage(next);
    select(books[(next - 1) * PAGE_SIZE].bookId!);
  };

  return <section className="version-a-account-review">
    <h2>Đánh giá sách</h2>
    <header>
      <button type="button" disabled={busy} onClick={onClose}>Đơn #{order.id}</button>
      <span>Đã hoàn tất</span><strong>{reviews.size} / {books.length} đã đánh giá</strong>
    </header>
    {!selected ? <p>Không có sản phẩm có thể đánh giá.</p> : <div className="version-a-review-layout">
      <div>
        <nav aria-label="Chọn sách để đánh giá">
          {books.slice(start, start + PAGE_SIZE).map(item => <button key={item.bookId}
            type="button" disabled={busy} aria-pressed={active === item.bookId} onClick={() => select(item.bookId!)}>
            <OrderThumbnail item={item} fallback={<span className="version-a-review-cover-fallback" aria-hidden="true"><PackageCheck size={20}/></span>}/>
            <div><strong>{item.title}</strong><small>{reviews.has(item.bookId!) ? 'Đã đánh giá' : active === item.bookId ? 'Đang đánh giá' : 'Chưa đánh giá'}</small></div>
          </button>)}
        </nav>
        {lastPage > 1 && <nav className="version-a-review-pagination" aria-label="Phân trang sách đánh giá">
          <span>{start + 1}–{Math.min(start + PAGE_SIZE, books.length)} trong {books.length} cuốn</span>
          <button onClick={() => changePage(page - 1)} disabled={busy || page <= 1}>Trước</button>
          <button onClick={() => changePage(page + 1)} disabled={busy || page >= lastPage}>Sau</button>
        </nav>}
      </div>
      <section className="version-a-review-panel" aria-label={selected.title}>
        <h3>{selected.title}</h3>
        {message && <p role="status">{message}</p>}
        {review && !editing ? <>
          <p>Đánh giá của bạn</p>
          <div className="version-a-review-score"><Stars value={review.rating}/><b>{ratingLabels[review.rating]}</b></div>
          {review.comment && <blockquote>{review.comment}</blockquote>}
          {review.canEdit ? <button className="version-a-order-primary" onClick={() => { setEditing(true); setMessage(''); }}>Sửa đánh giá</button>
            : <p>Đã sử dụng lượt chỉnh sửa duy nhất.</p>}
        </> : <ReviewEditor key={selected.bookId} bookId={selected.bookId!} review={review}
          onCancel={() => setEditing(false)} onBusy={setBusy} onSaved={next => {
            setReviews(current => new Map(current).set(selected.bookId!, next));
            setEditing(false);
            setMessage('Đã lưu đánh giá.');
            onChanged();
          }}/>}
      </section>
    </div>}
  </section>;
}
