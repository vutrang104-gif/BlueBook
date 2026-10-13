import { bookIsPurchasable } from '../features/store/bookAvailability';
import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Info, Minus, Package, PenLine, Plus, ShieldCheck, ShoppingBag, ShoppingCart } from 'lucide-react';
import type { User } from '../types/app';
import type { Book } from '../types/book';
import { BookReviews, Stars } from './Reviews';
import { ReleaseReminder } from '../features/notifications/ReleaseReminder';
import { BookCard } from './books/BookCard';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export function BookDetail({ book, related, user, onBack, onCategory, onLogin, onAdd }: { book: Book; related: Book[]; user: User | null; onBack: () => void; onCategory: () => void; onLogin: () => void; onAdd: (book: Book, quantity: number, openCart: boolean) => void }) {
  const [imageIndex, setImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [galleryBaseHeight, setGalleryBaseHeight] = useState<number | null>(null);
  const galleryRef = useRef<HTMLDivElement>(null);
  const [descriptionOverflow, setDescriptionOverflow] = useState(false);
  const descriptionRef = useRef<HTMLDivElement>(null);
  const [rating, setRating] = useState({ average: book.average_rating ?? 0, count: book.review_count ?? 0 });
  const updateRating = useCallback((average: number, count: number) => setRating({ average, count }), []);
  const images = book.images?.length ? book.images : book.image_url ? [book.image_url] : [];
  const available = bookIsPurchasable(book);
  const lowStock = available && book.stock <= 5;
  const description = (book.description ?? '').replace(/\r\n?/g, '\n').split('\n')
    .filter(line => !/^[\s.…]+$/.test(line)).join('\n').trim();
  const descriptionParagraphs = description.split(/\n\s*\n/);

  useEffect(() => {
    setImageIndex(0); setQuantity(1); setAdded(false); setDescriptionOpen(false); setGalleryBaseHeight(null);
    setRating({ average: book.average_rating ?? 0, count: book.review_count ?? 0 });
  }, [book.id]);
  useEffect(() => {
    if (images.length < 2) return;
    const timer = window.setInterval(() => setImageIndex(current => (current + 1) % images.length), 5000);
    return () => window.clearInterval(timer);
  }, [book.id, images.length]);
  useEffect(() => {
    const content = descriptionRef.current;
    if (!content || descriptionOpen) return;
    let active = true;
    const measure = () => {
      if (active) setDescriptionOverflow(content.scrollHeight > content.clientHeight + 1);
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(content);
    if (typeof document !== 'undefined') void document.fonts?.ready.then(measure);
    return () => { active = false; observer?.disconnect(); };
  }, [description, descriptionOpen]);

  const purchase = (openCart: boolean) => {
    if (!user) return onLogin();
    if (user.role !== 'customer' || !available) return;
    onAdd(book, Math.min(quantity, book.stock), openCart); setAdded(!openCart);
  };
  const changeImage = (delta: number) => setImageIndex((imageIndex + delta + images.length) % images.length);
  const toggleDescription = () => {
    const gallery = galleryRef.current;
    // Capture the existing collapsed size once, rather than guessing a height
    // or continuously synchronizing the gallery with expanded content.
    setGalleryBaseHeight(!descriptionOpen && gallery && window.matchMedia('(min-width: 801px)').matches
      ? gallery.getBoundingClientRect().height : null);
    setDescriptionOpen(current => !current);
  };

  return <main className="book-detail-page">
    <div className="wrap">
      <nav className="detail-breadcrumb" aria-label="Đường dẫn">
        <button onClick={onBack}>Tủ sách</button><span aria-hidden="true">/</span>
        <button onClick={onCategory}>{book.category || 'Sách BlueBook'}</button><span aria-hidden="true">/</span>
        <span title={book.title}>{book.title}</span>
      </nav>
      <section className={`detail-layout${descriptionOpen ? ' is-description-expanded' : ''}`} style={descriptionOpen && galleryBaseHeight !== null ? { '--detail-gallery-base-height': `${galleryBaseHeight}px` } as CSSProperties : undefined} aria-label="Chi tiết sách">
        <div className="detail-gallery" ref={galleryRef}>
          <div className="detail-main-image">
            {images.length ? <img key={`${book.id}-${imageIndex}`} className="gallery-image-slide" src={images[imageIndex]} alt={`${book.title} - ảnh ${imageIndex + 1}`}/> : <div className="detail-placeholder"><strong>{book.title}</strong><small>{book.author}</small></div>}
            {images.length > 1 && <>
              <button className="gallery-arrow previous" onClick={() => changeImage(-1)} aria-label="Ảnh trước"><ChevronLeft/></button>
              <button className="gallery-arrow next" onClick={() => changeImage(1)} aria-label="Ảnh tiếp theo"><ChevronRight/></button>
            </>}
          </div>
          {images.length > 1 && <div className="detail-thumbnails" aria-label="Chọn hình ảnh sản phẩm">
            {images.map((image, index) => <button key={`${image}-${index}`} className={imageIndex === index ? 'active' : ''} onClick={() => setImageIndex(index)} aria-label={index === 0 ? 'Xem bìa sách' : `Xem ảnh ${index + 1}`} aria-pressed={imageIndex === index}><img src={image} alt=""/></button>)}
          </div>}
        </div>
        <div className="detail-content">
          <button className="detail-category" onClick={onCategory}>{book.category || 'Sách BlueBook'}</button>
          <h1>{book.title}</h1>
          <div className="detail-meta"><span className="detail-author"><PenLine size={15} aria-hidden="true"/>Tác giả <b>{book.author}</b></span><a className="detail-rating-link" href="#book-reviews"><Stars value={rating.average}/><span>{rating.count ? `${rating.average.toFixed(1)} / 5 · ${rating.count} đánh giá` : 'Chưa có đánh giá'}</span></a></div>
          <div className="detail-purchase-card">
            <div className="detail-price-row"><div className="detail-price"><span>GIÁ BÁN</span><strong>{money.format(book.price)}</strong></div><span className={`stock-banner ${available ? `available${lowStock ? ' low-stock' : ''}` : 'sold-out'}`}><Package size={16} aria-hidden="true"/>{book.is_active === false || book.release_status === 'cancelled' ? 'Ngừng bán' : book.is_upcoming ? 'Sắp mở bán' : available ? `Còn ${book.stock} cuốn` : 'Tạm hết hàng'}</span></div>
            {user?.role === 'admin' ? <div className="admin-purchase-note"><ShieldCheck/>Tài khoản quản trị đang xem trước trang sản phẩm.</div> : book.is_upcoming ? <ReleaseReminder book={book} user={user} onLogin={onLogin}/> : <>
              <div className="detail-purchase-controls">
                <div className="detail-quantity"><b>Số lượng</b><div><button aria-label="Giảm số lượng" disabled={quantity <= 1 || !available} onClick={() => setQuantity(current => Math.max(1, current - 1))}><Minus/></button><span aria-live="polite">{quantity}</span><button aria-label="Tăng số lượng" disabled={quantity >= book.stock || !available} onClick={() => setQuantity(current => Math.min(book.stock, current + 1))}><Plus/></button></div></div>
                <div className="detail-actions"><button className="add-detail" disabled={!available} onClick={() => purchase(false)}><ShoppingCart size={16} aria-hidden="true"/><span>{added ? 'Đã thêm vào giỏ' : 'Thêm vào giỏ'}</span></button><button className="buy-detail" disabled={!available} onClick={() => purchase(true)}><ShoppingBag size={16} aria-hidden="true"/><span>Mua ngay</span></button></div>
              </div>
            </>}
          </div>
          {description && <section className={`detail-description-card${descriptionOpen ? ' is-expanded' : ''}`} aria-labelledby="book-description-heading">
            <h2 id="book-description-heading" className="detail-section-heading"><BookOpen size={17} aria-hidden="true"/>Giới thiệu</h2>
            <div id="book-description" ref={descriptionRef}>{descriptionParagraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
            {descriptionOverflow && <button onClick={toggleDescription} aria-expanded={descriptionOpen} aria-controls="book-description">{descriptionOpen ? 'Thu gọn' : 'Xem thêm'}</button>}
          </section>}
        </div>
      </section>
      <div className="detail-lower-grid">
        <section className="detail-information"><h2 className="detail-section-heading"><Info size={17} aria-hidden="true"/>Thông tin sách</h2><dl>
          <div><dt>Tác giả</dt><dd>{book.author}</dd></div>
          <div><dt>Thể loại</dt><dd>{book.category || 'Chưa phân loại'}</dd></div>
          <div><dt>Trạng thái</dt><dd>{book.is_active === false ? 'Ngừng bán' : book.is_upcoming ? 'Sắp mở bán' : available ? 'Đang bán' : 'Tạm hết hàng'}</dd></div>
          <div><dt>Giá hiện tại</dt><dd>{money.format(book.price)}</dd></div>
          <div><dt>Đánh giá</dt><dd>{rating.count ? `${rating.average.toFixed(1)} / 5` : 'Chưa có'}</dd></div>
        </dl></section>
        <BookReviews key={`${book.id}-${user?.id ?? 'guest'}`} bookId={book.id} user={user} presentation="detail" onSummary={updateRating}/>
      </div>
      {related.length > 0 && <section className="related-books"><span className="eyebrow">GỢI Ý ĐỌC TIẾP</span><h2>Có thể bạn cũng thích</h2><div className="related-book-grid">{related.map(item => <BookCard key={item.id} book={item}/>)}</div></section>}
    </div>
  </main>;
}
