import { BookBadges } from './BookBadges';
import { useState, type CSSProperties, type ReactNode } from 'react';
import type { Book } from '../../types/book';
import type { OrderItem } from '../../types/app';
import { getBookPresentation } from './bookPresentation';

const stars = [[4,4],[41,11],[78,32],[23,67],[60,28],[5,91],[42,80],[79,83],[24,12],[61,43],[6,88],[43,59],[80,44],[25,43],[62,56],[7,83],[44,36],[81,91],[26,72],[63,67],[8,76],[45,11],[82,48],[27,11]];

export function BookArtwork({ book, view, children }: { book: Book; view: 'detail' | 'quick'; children: ReactNode }) {
  const presentation = getBookPresentation(book);
  const artwork = presentation?.artwork ?? (presentation ? 'paper' : undefined);
  return <div className={`version-a-book-art version-a-book-art--${view}`} data-artwork={artwork}
    style={{ '--book-paper': presentation?.color } as CSSProperties}>
    {artwork === 'midnight' && <div aria-hidden="true" className="version-a-night">
      {[0, 1, 2, 3].map(ring => <i key={ring} style={{ '--ring': ring } as CSSProperties}/>)}
      {stars.map(([left, top], index) => <b key={index} style={{ left: `${left}%`, top: `${top}%` }}/>)}
    </div>}
    {(book.stock <= 0 || book.is_upcoming) && <BookBadges book={book}/>}
    {children}
  </div>;
}

export function bookCover(book: Book) {
  return book.image_url || book.images?.[0] || getBookPresentation(book)?.cover;
}

type CoverProps = { fallback?: ReactNode; alt?: string; className?: string; loading?: 'eager' | 'lazy' };

function CoverImage({ sources, fallback = null, alt = '', className, loading }: CoverProps & { sources: (string | null | undefined)[] }) {
  const [failed, setFailed] = useState<string[]>([]);
  const source = sources.find(value => !!value && !failed.includes(value));
  return source ? <img src={source} alt={alt} className={className} loading={loading}
    onError={() => setFailed(previous => [...previous, source])}/> : fallback;
}

export function BookThumbnail({ book, preferred, ...props }: CoverProps & { book: Book; preferred?: string }) {
  return <CoverImage sources={[preferred,book.image_url,...(book.images ?? []),getBookPresentation(book)?.cover]} {...props}/>;
}

export function OrderThumbnail({ item, ...props }: CoverProps & { item: OrderItem }) {
  const fallbackCover = item.author ? getBookPresentation({ title: item.title, author: item.author })?.cover : undefined;
  return <CoverImage sources={[item.imageUrl,fallbackCover]} {...props}/>;
}
