import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { bookIsPurchasable } from '../features/store/bookAvailability';
import { ReleaseReminder } from '../features/notifications/ReleaseReminder';
import type { User } from '../types/app';
import type { Book } from '../types/book';
import { BookReviews } from './Reviews';
import { BookCard, bookPresentationAt } from './books/BookCard';
import { BookArtwork, BookThumbnail, bookCover } from './books/BookArtwork';
import { SaveBookButton } from './books/SaveBookButton';

const money = (value: number) => `${value.toLocaleString('vi-VN')}₫`;

export function BookDetail({ book, related, user, onBack, onCategory, onLogin, onPurchase }: {
  book: Book;
  related: Book[];
  user: User | null;
  onBack: () => void;
  onCategory: () => void;
  onLogin: () => void;
  onPurchase: (book: Book, quantity: number, buyNow: boolean) => void;
}) {
  const [imageIndex, setImageIndex] = useState(0);
  const saveId = useId();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [descriptionOverflow, setDescriptionOverflow] = useState(false);
  const descriptionRef = useRef<HTMLDivElement>(null);
  const imageDialog = useRef<HTMLDialogElement>(null);
  const [rating, setRating] = useState({ average: book.average_rating ?? 0, count: book.review_count ?? 0 });
  const updateRating = useCallback((average: number, count: number) => setRating({ average, count }), []);
  const cover = bookCover(book);
  const gallery = [...new Set((book.images ?? []).filter(Boolean))];
  const images = gallery.length ? gallery : cover ? [cover] : [];
  const activeImageIndex = Math.min(imageIndex, Math.max(0, images.length - 1));
  const currentImage = images[activeImageIndex];
  const available = bookIsPurchasable(book);
  const count = available ? Math.min(quantity, book.stock) : 0;
  const category = book.category || 'Sách Bluebook';
  const description = (book.description ?? '').replace(/\r\n?/g, '\n').split('\n').filter(line => !/^[\s.…]+$/.test(line)).join('\n').trim();
  const stock = book.is_upcoming ? book.release_at ? `Mở bán ngày ${new Date(book.release_at).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'})}` : 'Sắp mở bán' : available ? `Còn ${book.stock} cuốn` :
    book.is_active === false || book.category_is_active === false || book.release_status === 'cancelled' ? 'Ngừng bán' : 'Hết hàng';

  useEffect(() => {
    const content = descriptionRef.current;
    if (!content || descriptionOpen) return;
    const measure = () => setDescriptionOverflow(content.scrollHeight > content.clientHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    measure();
    return () => observer.disconnect();
  }, [description, descriptionOpen]);

  const purchase = (buyNow: boolean) => {
    if (!user) return onLogin();
    if (user.role !== 'customer' || !available) return;
    onPurchase(book, count, buyNow);
    setAdded(!buyNow);
  };
  const changeImage = (delta: number) => setImageIndex(current => images.length ? (Math.min(current, images.length - 1) + delta + images.length) % images.length : 0);

  return <main className="version-a-book-detail">
    <nav className="version-a-book-breadcrumb" aria-label="Đường dẫn">
      <button onClick={onBack}>← Tất cả sách</button>
      <span aria-hidden="true">/</span>
      <button onClick={onCategory}>{category}</button>
    </nav>
    <section className="version-a-book-layout" aria-label="Chi tiết sách">
      <div className="version-a-book-gallery" data-multiple={images.length > 1 || undefined}>
        <BookArtwork book={book} view="detail">
          {currentImage ? <button className="version-a-book-zoom" onClick={() => imageDialog.current?.showModal()} aria-label={`Phóng to bìa ${book.title}`}>
            <BookThumbnail book={book} preferred={currentImage} alt={`Bìa ${book.title}`} fallback={<p>Chưa tải được ảnh bìa</p>}/>
          </button> : <p>Chưa có ảnh bìa</p>}
          {images.length > 1 && <>
            <button className="version-a-gallery-arrow" data-side="previous" onClick={() => changeImage(-1)} aria-label="Ảnh trước"><ChevronLeft/></button>
            <button className="version-a-gallery-arrow" data-side="next" onClick={() => changeImage(1)} aria-label="Ảnh tiếp theo"><ChevronRight/></button>
          </>}
        </BookArtwork>
        {images.length > 1 && <div className="version-a-book-thumbnails" role="group" aria-label="Chọn hình ảnh sản phẩm">
          {images.map((source, index) => <button key={`${source}-${index}`} onClick={() => setImageIndex(index)}
            aria-label={`Xem ảnh ${index + 1}`} aria-pressed={activeImageIndex === index}><BookThumbnail book={book} preferred={source}/></button>)}
        </div>}
      </div>
      <div className="version-a-book-content">
        <button className="book-detail-category-link" onClick={onCategory}>{category}</button>
        <h1>{book.title}</h1>
        <p className="book-detail-author">{book.author}</p>
        <div className="book-detail-price">
          <strong>{money(book.price)}</strong>
          <span data-available={available} data-upcoming={book.is_upcoming || undefined}>{stock}</span>
        </div>
        <div className="book-detail-actions-line">
        {user?.role === 'admin' ? <p>Tài khoản quản trị đang xem trước trang sản phẩm.</p> :
          book.is_upcoming ? <ReleaseReminder book={book} user={user} onLogin={onLogin}/> :
            <div className="book-detail-purchase">
              <div className="book-detail-quantity" data-unavailable={!available || undefined} role="group" aria-label="Số lượng">
                <button aria-label="Giảm số lượng" disabled={count <= 1 || !available} onClick={() => setQuantity(count - 1)}><Minus size={13}/></button>
                <span aria-live="polite">{count}</span>
                <button aria-label="Tăng số lượng" disabled={count >= book.stock || !available} onClick={() => setQuantity(count + 1)}><Plus size={13}/></button>
              </div>
              <button className="book-detail-buy-primary" disabled={!available} onClick={() => purchase(false)}>{added ? 'Đã thêm vào giỏ' : 'Thêm vào giỏ'} <span aria-hidden="true">→</span></button>
              <button className="book-detail-buy-now" disabled={!available} onClick={() => purchase(true)}>Mua ngay <span aria-hidden="true">→</span></button>
            </div>}
        {user?.role !== 'admin' && <div className="book-detail-save"><SaveBookButton id={saveId} book={book}/><label htmlFor={saveId}>Lưu sách</label></div>}
        </div>
        <section className="book-detail-introduction" id="book-introduction">
          <h2>Giới thiệu sách</h2>
          <div id="book-description" className={descriptionOpen ? 'is-expanded' : ''} ref={descriptionRef}>
            {description || 'Thông tin giới thiệu cuốn sách đang được cập nhật.'}
          </div>
          {descriptionOverflow && <button onClick={() => setDescriptionOpen(open => !open)}
            aria-expanded={descriptionOpen} aria-controls="book-description">{descriptionOpen ? 'Thu gọn' : 'Đọc tiếp'}</button>}
        </section>
        <dl className="book-detail-publication">
          <div><dt>Ngôn ngữ</dt><dd>{book.publication_language || 'Chưa cập nhật'}</dd></div>
          <div><dt>Số trang</dt><dd>{book.publication_pages ? `${book.publication_pages} trang` : 'Chưa cập nhật'}</dd></div>
          <div><dt>Hình thức</dt><dd>{book.publication_format || 'Chưa cập nhật'}</dd></div>
        </dl>
        <div className="book-detail-footnote">
          <span>Giao hàng tận nơi · COD hoặc thanh toán trực tuyến</span>
          <a href={related.length ? '#related-books' : '#book-reviews'}>Khám phá thêm →</a>
        </div>
      </div>
    </section>
    {related.length > 0 && <section className="version-a-related" id="related-books">
      <div><h2>Cùng kệ sách</h2><Link to="/books">Khám phá tủ sách →</Link></div>
      <div className="version-a-related-grid">
        {related.map((item, index) => <BookCard key={item.id} book={item} variant="editorial" presentation={bookPresentationAt(index)}/>)}
      </div>
    </section>}
    {rating.count > 0 && <a className="version-a-review-jump" href="#book-reviews">{rating.average.toFixed(1)} / 5 · {rating.count} đánh giá</a>}
    <BookReviews key={`${book.id}-${user?.id ?? 'guest'}`} bookId={book.id} user={user} presentation="detail" onSummary={updateRating}/>
    {!user && <button className="version-a-review-jump" onClick={onLogin}>Đăng nhập để kiểm tra quyền đánh giá</button>}
    <dialog ref={imageDialog} className="book-cover-dialog" aria-label={`Bìa sách ${book.title}`}
      onClick={event => { if (event.target === event.currentTarget) imageDialog.current?.close(); }}>
      <button autoFocus className="close-button" aria-label="Đóng ảnh bìa" onClick={() => imageDialog.current?.close()}><X/></button>
      {currentImage && <BookThumbnail book={book} preferred={currentImage} alt={book.title} fallback={<p>Chưa tải được ảnh bìa</p>}/>}
    </dialog>
  </main>;
}
