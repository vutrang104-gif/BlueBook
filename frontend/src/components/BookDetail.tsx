import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, Heart, Minus, Plus, ShoppingCart, Truck, X, ZoomIn } from 'lucide-react';
import { Link } from 'react-router-dom';
import { bookIsPurchasable } from '../features/store/bookAvailability';
import { ReleaseReminder } from '../features/notifications/ReleaseReminder';
import type { User } from '../types/app';
import type { Book } from '../types/book';
import { BookReviews, Stars } from './Reviews';
import { BookCard, bookPresentationAt } from './books/BookCard';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export function BookDetail({ book, related, user, onBack, onCategory, onLogin, onAdd }: { book: Book; related: Book[]; user: User | null; onBack: () => void; onCategory: () => void; onLogin: () => void; onAdd: (book: Book, quantity: number, openCart: boolean) => void }) {
  const [imageIndex, setImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [descriptionOverflow, setDescriptionOverflow] = useState(false);
  const descriptionRef = useRef<HTMLDivElement>(null);
  const imageDialog = useRef<HTMLDialogElement>(null);
  const [rating, setRating] = useState({ average: book.average_rating ?? 0, count: book.review_count ?? 0 });
  const updateRating = useCallback((average: number, count: number) => setRating({ average, count }), []);
  const images = book.images?.length ? book.images : book.image_url ? [book.image_url] : [];
  const available = bookIsPurchasable(book);
  const description = (book.description ?? '').replace(/\r\n?/g, '\n').split('\n').filter(line => !/^[\s.…]+$/.test(line)).join('\n').trim();
  const paragraphs = description.split(/\n\s*\n/).filter(Boolean);
  useEffect(() => { setImageIndex(0); setQuantity(1); setAdded(false); setDescriptionOpen(false); }, [book.id]);
  useEffect(() => {
    const content = descriptionRef.current;
    if (!content || descriptionOpen) return;
    const measure = () => setDescriptionOverflow(content.scrollHeight > content.clientHeight + 1);
    const observer = new ResizeObserver(measure); observer.observe(content); measure();
    return () => observer.disconnect();
  }, [description, descriptionOpen]);
  const purchase = (openCart: boolean) => {
    if (!user) return onLogin();
    if (user.role !== 'customer' || !available) return;
    onAdd(book, Math.min(quantity, book.stock), openCart); setAdded(!openCart);
  };
  const changeImage = (delta: number) => setImageIndex(current => (current + delta + images.length) % images.length);
  return <main className="book-detail-page approved-detail"><div className="wrap">
    <nav className="detail-breadcrumb" aria-label="Đường dẫn"><Link to="/">Trang chủ</Link><span>/</span><button onClick={onBack}>Khám phá sách</button><span>/</span><button onClick={onCategory}>{book.category || 'Sách BlueBook'}</button></nav>
    <section className="detail-layout" aria-label="Chi tiết sách"><div className="detail-gallery"><div className="detail-main-image">
      <div className="detail-cover-slot">{images.length ? <button className="detail-cover-zoom" onClick={() => imageDialog.current?.showModal()} aria-label={`Phóng to bìa ${book.title}`}><img className="gallery-image-slide" src={images[imageIndex]} alt={`${book.title} - ảnh ${imageIndex + 1}`}/></button> : <div className="detail-cover-fallback"><strong>{book.title}</strong><small>{book.author}</small></div>}</div>
      {images.length>1 && <><button className="gallery-arrow previous" onClick={()=>changeImage(-1)} aria-label="Ảnh trước"><ChevronLeft/></button><button className="gallery-arrow next" onClick={()=>changeImage(1)} aria-label="Ảnh tiếp theo"><ChevronRight/></button></>}
    </div>{images.length>1 && <div className="detail-thumbnails" aria-label="Chọn hình ảnh sản phẩm">{images.map((image,index)=><button key={`${image}-${index}`} className={imageIndex===index?'active':''} onClick={()=>setImageIndex(index)} aria-label={`Xem ảnh ${index+1}`} aria-pressed={imageIndex===index}><img src={image} alt=""/></button>)}</div>}{images.length>0 && <button className="detail-enlarge" onClick={()=>imageDialog.current?.showModal()}>Xem bìa lớn hơn <ZoomIn size={14}/></button>}</div>
    <div className="detail-content"><button className="detail-category" onClick={onCategory}>{book.category || 'Sách BlueBook'} / {book.author}</button><h1>{book.title}</h1><div className="detail-meta"><a className="detail-rating-link" href="#book-reviews"><Stars value={rating.average}/><span>{rating.count ? `${rating.average.toFixed(1)} · ${rating.count} đánh giá` : 'Chưa có đánh giá'}</span></a></div>
      <div className="detail-purchase-card"><div className="detail-price-row"><div className="detail-price"><strong>{money.format(book.price)}</strong></div><span className={`stock-banner ${available?'available':'sold-out'}`}>{book.is_active===false || book.release_status==='cancelled' ? 'Ngừng bán' : book.is_upcoming ? 'Sắp mở bán' : available ? `● Còn ${book.stock} cuốn` : 'Tạm hết hàng'}</span></div>
      {user?.role==='admin' ? <div className="admin-purchase-note">Tài khoản quản trị đang xem trước trang sản phẩm.</div> : book.is_upcoming ? <ReleaseReminder book={book} user={user} onLogin={onLogin}/> : <><div className="detail-quantity"><b>Số lượng</b><div><button aria-label="Giảm số lượng" disabled={quantity<=1||!available} onClick={()=>setQuantity(current=>Math.max(1,current-1))}><Minus/></button><span aria-live="polite">{quantity}</span><button aria-label="Tăng số lượng" disabled={quantity>=book.stock||!available} onClick={()=>setQuantity(current=>Math.min(book.stock,current+1))}><Plus/></button></div></div><div className="detail-actions"><button className="add-detail" disabled={!available} onClick={()=>purchase(false)}><ShoppingCart size={16}/><span>{added?'Đã thêm vào giỏ':'Thêm vào giỏ'}</span></button><button className="buy-detail" disabled={!available} onClick={()=>purchase(true)}><ArrowRight size={16}/><span>Mua ngay</span></button></div><p className="detail-purchase-note">Bạn có thể xem lại giỏ hàng trước khi thanh toán.</p></>}
      </div><div className="detail-trust"><span><BookOpen/>Sách chính hãng</span><span><Truck/>Giao hàng toàn quốc</span><span><Heart/>Đồng hành cùng bạn</span></div>
    </div></section>
    <nav className="detail-section-nav" aria-label="Nội dung sách"><a href="#book-introduction">Giới thiệu sách</a><a href="#book-reviews">Bạn đọc nhận xét</a>{related.length>0 && <a href="#related-books">Sách liên quan</a>}</nav>
    <div className="detail-editorial-grid"><section className={`detail-description-card${descriptionOpen?' is-expanded':''}`} id="book-introduction"><span className="bb-eyebrow">BÊN TRONG NHỮNG TRANG SÁCH</span><h2>Khám phá những trang sách</h2><div id="book-description" ref={descriptionRef}>{paragraphs.length ? paragraphs.map((paragraph,index)=><p key={index}>{paragraph}</p>) : <p>Thông tin giới thiệu cuốn sách đang được cập nhật.</p>}</div>{descriptionOverflow && <button onClick={()=>setDescriptionOpen(current=>!current)} aria-expanded={descriptionOpen} aria-controls="book-description">{descriptionOpen?'Thu gọn':'Đọc tiếp phần giới thiệu'} ↓</button>}</section><aside className="detail-information"><span className="bb-eyebrow">GỢI Ý CHO BẠN ĐỌC</span><h2>Thêm một cuốn sách,<br/>thêm một chân trời.</h2><dl><div><dt>Tác giả</dt><dd>{book.author}</dd></div><div><dt>Thể loại</dt><dd>{book.category || 'Chưa phân loại'}</dd></div></dl></aside></div>
    <BookReviews key={`${book.id}-${user?.id??'guest'}`} bookId={book.id} user={user} presentation="detail" onSummary={updateRating}/>
    {!user && <button className="detail-login-review" onClick={onLogin}>Đăng nhập để xem quyền đánh giá từ đơn hàng của bạn.</button>}
    {related.length>0 && <section className="related-books" id="related-books"><div className="bb-section-heading"><h2>Tiếp nối hành trình đọc</h2><Link to="/books">Khám phá tủ sách <ArrowRight size={16}/></Link></div><div className="related-book-grid">{related.slice(0,4).map((item,index)=><BookCard key={item.id} book={item} presentation={bookPresentationAt(index)}/>)}</div></section>}
    <dialog ref={imageDialog} className="book-cover-dialog" aria-label={`Bìa sách ${book.title}`} onClick={event=>{if(event.target===event.currentTarget)imageDialog.current?.close();}}><button autoFocus className="close-button" aria-label="Đóng ảnh bìa" onClick={()=>imageDialog.current?.close()}><X/></button>{images.length>0 && <img src={images[imageIndex]} alt={book.title}/>}</dialog>
  </div></main>;
}
