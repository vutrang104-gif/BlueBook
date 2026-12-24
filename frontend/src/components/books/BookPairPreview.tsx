import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { readingPairs } from '../../pages/storeEditorialData';
import { fetchBooks } from '../../services/books';
import { curatedBookCover } from './bookPresentation';
import './book-pair-preview.css';

export function BookPairPreview({ index, total, label }: { index: number; total?: number; label: string }) {
  const pair = readingPairs[index];
  const dialog = useRef<HTMLDialogElement>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const open = async () => {
    dialog.current?.showModal();
    if (total !== undefined || loading) return;
    setPrice(null);
    setLoading(true);
    try {
      const books = await Promise.all(pair.books.map(async title => {
        const result = await fetchBooks(title, '', 8);
        return result.items.find(book => book.title === title);
      }));
      if (books.every(book => book)) setPrice(books.reduce((sum, book) => sum + (book?.price ?? 0), 0));
    } catch {
      setPrice(null);
    } finally {
      setLoading(false);
    }
  };
  const amount = total ?? price;
  return <>
    <button className="book-pair-trigger" type="button" aria-haspopup="dialog" onClick={() => void open()}>{label}</button>
    <dialog className="book-pair-preview" ref={dialog} aria-label={pair.title}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="book-pair-layout">
        <button type="button" autoFocus aria-label="Đóng combo" onClick={() => dialog.current?.close()}><X size={22}/></button>
        <div className="book-pair-art">{pair.books.map(title => <img key={title} src={curatedBookCover(title)} alt="" />)}</div>
        <div className="book-pair-content">
          <span>COMBO SÁCH　 /　 {String(index + 1).padStart(2, '0')}</span>
          <h2>{pair.title}</h2>
          <div>{pair.books.map(title => <div key={title}>{title}</div>)}</div>
          <strong aria-live="polite">{amount !== null ? `${amount.toLocaleString('vi-VN')}₫` : loading ? 'Đang tải giá…' : 'Chưa có đủ giá sách'}</strong>
          <Link to={`/combos?set=${pair.slug}`} onClick={() => dialog.current?.close()}>Tiếp tục xem sách　 →</Link>
        </div>
      </div>
    </dialog>
  </>;
}
