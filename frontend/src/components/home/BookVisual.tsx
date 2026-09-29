import type { Book } from '../../types/book';
import { getFeaturedTheme, themeVariables, type FeaturedTheme } from './featuredThemes';

type Props = {
  book: Book;
  index?: number;
  className?: string;
  decorative?: boolean;
  theme?: FeaturedTheme;
};

export function BookVisual({ book, index = 0, className = '', decorative = false, theme: suppliedTheme }: Props) {
  const theme = suppliedTheme || getFeaturedTheme(book, index);
  const hasImage = Boolean(book.image_url);

  return <div className={`cinematic-book cover-layout-${theme.layout} cover-motif-${theme.motif} ${theme.curated ? 'cover-curated' : 'cover-generated'} ${hasImage ? 'has-cover-image' : ''} ${className}`} style={themeVariables(theme)} aria-hidden={decorative || undefined} data-theme={theme.key}>
    <span className="cinematic-book-back"/>
    <span className="cinematic-book-pages"/>
    <div className="cinematic-book-cover" style={book.image_url ? { backgroundImage: `url(${book.image_url})` } : undefined}>
      {!book.image_url && <>
        <div className="cinematic-cover-top"><span>BLUEBOOK</span><i>{String(index + 1).padStart(2, '0')}</i></div>
        <div className="cinematic-cover-rule"/>
        <div className="cinematic-cover-art" aria-hidden="true"><i/><i/><i/></div>
        <strong>{book.title}</strong>
        <div className="cinematic-cover-bottom"><span>{book.author}</span><small>{book.category || 'Tuyển chọn'}</small></div>
      </>}
    </div>
    <span className="cinematic-book-spine"><i>BLUEBOOK</i></span>
    <span className="cinematic-book-edge"/>
  </div>;
}
