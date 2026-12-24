import { useId, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { bookIsPurchasable } from '../../features/store/bookAvailability';
import { useStore } from '../../features/store/StoreContext';
import type { Book } from '../../types/book';
import { SaveBookButton } from './SaveBookButton';
import { BookArtwork, BookThumbnail } from './BookArtwork';
import { getBookPresentation } from './bookPresentation';
import { ReleaseReminder } from '../../features/notifications/ReleaseReminder';

const money = (value: number) => `${value.toLocaleString('vi-VN')}₫`;

export function QuickBookView({ book, trigger, triggerClass = 'quick-book-trigger', onOpen, onExitToStore }: {
  book: Book;
  trigger?: ReactNode;
  triggerClass?: string;
  onOpen?: () => void;
  onExitToStore?: () => void;
}) {
  const { user, addToCart, setLoginOpen } = useStore();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const saveId = useId();
  const close = () => dialog.current?.close();
  const exit = () => { close(); onExitToStore?.(); };
  const available = bookIsPurchasable(book);
  const artwork = getBookPresentation(book)?.artwork;
  const secondary = artwork !== 'orange' && artwork !== 'midnight';
  const stock = book.is_upcoming ? 'Sắp mở bán' : available ? `Còn ${book.stock} cuốn` :
    book.is_active === false || book.category_is_active === false || book.release_status === 'cancelled' ? 'Ngừng bán' : 'Hết hàng';
  const add = () => { exit(); addToCart(book); };

  return <>
    <button type="button" className={triggerClass} onClick={() => {
      onOpen?.();
      dialog.current?.showModal();
      setOpen(true);
    }} aria-haspopup="dialog" aria-label={`Xem nhanh ${book.title}`}>{trigger ?? 'Xem nhanh'}</button>
    <dialog ref={dialog} className="quick-book-dialog" aria-labelledby={titleId} onClose={() => setOpen(false)}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) close();
      }}>
      {open && <div className="quick-book-layout" data-secondary-layout={secondary || undefined}>
        <button type="button" className="quick-book-close" aria-label="Đóng xem nhanh" onClick={close} autoFocus>×</button>
        <BookArtwork book={book} view="quick">
          <BookThumbnail book={book} alt={`Bìa ${book.title}`} fallback={<p>Chưa có ảnh bìa</p>}/>
        </BookArtwork>
        <div className="quick-book-content">
          <p className="quick-book-eyebrow">Xem nhanh{book.category && <><span aria-hidden="true">/</span><span>{book.category}</span></>}</p>
          <h2 id={titleId}>{book.title}</h2>
          <p>{book.author}</p>
          <div className="quick-book-price"><strong>{money(book.price)}</strong><span data-available={available} data-upcoming={book.is_upcoming || undefined}>{stock}</span></div>
          {user?.role !== 'admin' && <div className="quick-book-actions">
            {book.is_upcoming ? <ReleaseReminder book={book} user={user} variant="card" onLogin={()=>{exit();setLoginOpen(true)}}/> : !secondary && <button type="button" className="quick-book-add" disabled={!available} onClick={add}>Thêm vào giỏ <span aria-hidden="true">→</span></button>}
            <SaveBookButton id={saveId} book={book} onLoginRequired={exit}/>
            {secondary && <label htmlFor={saveId}>Lưu để đọc sau</label>}
          </div>}
          <div className="quick-book-links">
            <Link className="quick-book-detail" to={`/books/${book.id}`} onClick={exit}>Xem chi tiết sách <span aria-hidden="true">→</span></Link>
            {secondary && user?.role !== 'admin' && available && <button type="button" className="quick-book-compact-add" onClick={add}>Thêm vào giỏ</button>}
          </div>
        </div>
      </div>}
    </dialog>
  </>;
}
