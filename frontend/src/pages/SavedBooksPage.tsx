import { Link } from 'react-router-dom';
import { BookCard, bookPresentationAt } from '../components/books/BookCard';
import { useSavedBooks } from '../features/store/SavedBooksContext';

export function SavedBooksPage() {
  const { books, loading, error, retry } = useSavedBooks();
  const empty = !loading && !error && books.length === 0;
  return <main className="saved-books-page">
    <div className="page-container">
      <div className="saved-books-heading">
        <h1>Sách đã lưu</h1>
        {!empty && <Link className="saved-books-browse" to="/books">Tiếp tục chọn sách <span aria-hidden="true">→</span></Link>}
      </div>
      {loading ? <p className="notice" role="status">Đang tải sách đã lưu…</p>
        : error ? <div className="notice" role="alert">{error} <button type="button" onClick={retry}>Thử lại</button></div>
        : books.length ? <div className="saved-books-grid">
          {books.map((book, index) => <BookCard key={book.id} book={book} variant="saved" presentation={bookPresentationAt(index)}/>)}
        </div>
        : <section className="saved-books-empty" aria-labelledby="saved-books-empty-title">
          <div className="saved-books-empty-inner">
            <div className="saved-books-empty-icon" aria-hidden="true">
              <img src="/bluebook/version-a/heart-outline.svg" width="29" height="29" alt=""/>
            </div>
            <h2 id="saved-books-empty-title">Chưa có sách đã lưu</h2>
            <p>Chạm vào trái tim trên những cuốn sách bạn thích để lưu lại và xem sau.</p>
            <Link className="saved-books-browse saved-books-empty-cta" to="/books">Khám phá sách <span aria-hidden="true">→</span></Link>
          </div>
        </section>}
    </div>
  </main>;
}
