import { useEffect, useState } from 'react';
import { BookOpen, Check, ChevronLeft, ChevronRight, Minus, Plus, RotateCcw, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import type { User } from '../types/app';
import type { Book } from '../types/book';
import { BookReviews } from './Reviews';
import { BookCard } from './books/BookCard';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const colors = ['#dfd4c8', '#d4dfd3', '#f1dfc9', '#d5d8e4', '#e6d6d8', '#d7e2dc'];

export function BookDetail({ book, related, user, onBack, onCategory, onLogin, onAdd }: { book: Book; related:Book[]; user: User | null; onBack: () => void; onCategory: () => void; onLogin: () => void; onAdd: (book: Book, quantity: number, openCart: boolean) => void }) {
  const [imageIndex, setImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const images = book.images?.length ? book.images : book.image_url ? [book.image_url] : [];
  useEffect(() => { setImageIndex(0); setQuantity(1); setAdded(false); }, [book.id]);
  useEffect(() => {
    if (images.length < 2) return;
    const timer = window.setInterval(() => setImageIndex(current => (current + 1) % images.length), 5000);
    return () => window.clearInterval(timer);
  }, [book.id, images.length]);
  const purchase = (openCart: boolean) => {
    if (!user) return onLogin();
    if (user.role !== 'customer' || book.stock < 1) return;
    onAdd(book, quantity, openCart); setAdded(!openCart);
  };
  const changeImage = (delta: number) => setImageIndex((imageIndex + delta + images.length) % images.length);
  return <main className="book-detail-page">
    <div className="wrap"><nav className="detail-breadcrumb" aria-label="Đường dẫn"><button onClick={onBack}>Tủ sách</button><ChevronRight/><button onClick={onCategory}>{book.category || 'Sách BlueBook'}</button><ChevronRight/><span title={book.title}>{book.title}</span></nav>
      <section className="detail-layout">
        <div className="detail-gallery"><div className="detail-main-image" style={{ backgroundColor: colors[book.id % colors.length] }}>{images.length ? <img key={`${book.id}-${imageIndex}`} className="gallery-image-slide" src={images[imageIndex]} alt={`${book.title} - ảnh ${imageIndex + 1}`}/> : <div className="detail-placeholder"><span>BLUEBOOK / COLLECTION</span><strong>{book.title}</strong><small>{book.author}</small><BookOpen/></div>}{images.length > 1 && <><button className="gallery-arrow previous" onClick={() => changeImage(-1)} aria-label="Ảnh trước"><ChevronLeft/></button><button className="gallery-arrow next" onClick={() => changeImage(1)} aria-label="Ảnh tiếp theo"><ChevronRight/></button><span className="gallery-counter">{imageIndex + 1} / {images.length}</span></>}</div>{images.length > 1 && <div className="detail-thumbnails">{images.map((image, index) => <button key={`${image}-${index}`} className={imageIndex === index ? 'active' : ''} onClick={() => setImageIndex(index)}><img src={image} alt=""/></button>)}</div>}</div>
        <div className="detail-content"><div className="detail-category">{book.category || 'Sách BlueBook'}</div><h1>{book.title}</h1><div className="detail-meta"><span>Tác giả <b>{book.author}</b></span><span>Mã sách <b>BB-{String(book.id).padStart(4, '0')}</b></span></div><p className="detail-description">{book.description || 'Một đầu sách được tuyển chọn dành cho bạn đọc BlueBook.'}</p><div className="detail-price"><strong>{money.format(book.price)}</strong><span>Đã bao gồm VAT</span></div><div className={`stock-banner ${book.stock > 0 ? 'available' : 'sold-out'}`}><Check/>{book.stock > 0 ? `Còn ${book.stock} cuốn trong kho` : 'Sách hiện đã hết hàng'}</div>
          {user?.role === 'admin' ? <div className="admin-purchase-note"><ShieldCheck/>Tài khoản quản trị đang xem trước trang sản phẩm.</div> : <><div className="detail-quantity"><b>Số lượng</b><div><button disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)}><Minus/></button><span>{quantity}</span><button disabled={quantity >= book.stock} onClick={() => setQuantity(quantity + 1)}><Plus/></button></div></div><div className="detail-actions">{user ? <><button className="add-detail" disabled={book.stock === 0} onClick={() => purchase(false)}>{added ? <Check/> : <ShoppingBag/>}{added ? 'Đã thêm vào giỏ' : 'Thêm vào giỏ hàng'}</button><button className="buy-detail" disabled={book.stock === 0} onClick={() => purchase(true)}>Mua ngay</button></> : <button className="buy-detail full" onClick={onLogin}>Đăng nhập để mua sách</button>}</div></>}
          <div className="detail-benefits"><div><Truck/><span><b>Giao hàng tiêu chuẩn</b><small>Kiểm tra thông tin nhận hàng khi đặt mua</small></span></div><div><RotateCcw/><span><b>Hỗ trợ đổi trả</b><small>Liên hệ BlueBook nếu sách có lỗi</small></span></div><div><ShieldCheck/><span><b>Thanh toán an toàn</b><small>Đơn hàng được admin xác nhận trước khi giao</small></span></div></div>
        </div>
      </section>
      <section className="detail-information"><span className="eyebrow">THÔNG TIN SẢN PHẨM</span><h2>Về cuốn sách này</h2><p>{book.description || 'Thông tin mô tả đang được cập nhật.'}</p><dl><div><dt>Tên sách</dt><dd>{book.title}</dd></div><div><dt>Tác giả</dt><dd>{book.author}</dd></div><div><dt>Thể loại</dt><dd>{book.category || 'Chưa phân loại'}</dd></div><div><dt>Tình trạng</dt><dd>{book.stock > 0 ? 'Còn hàng' : 'Hết hàng'}</dd></div></dl></section>
      <BookReviews bookId={book.id} user={user}/>
      {related.length>0&&<section className="related-books"><span className="eyebrow">GỢI Ý ĐỌC TIẾP</span><h2>Có thể bạn cũng thích</h2><div className="related-book-grid">{related.map(item=><BookCard key={item.id} book={item}/>)}</div></section>}
    </div>
  </main>;
}
