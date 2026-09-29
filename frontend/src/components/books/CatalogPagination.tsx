import { ChevronLeft, ChevronRight } from 'lucide-react';

function items(currentPage: number, totalPages: number): Array<number | string> {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
  const visible = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
  if (currentPage <= 3) { visible.add(2); visible.add(3); }
  if (currentPage >= totalPages - 2) { visible.add(totalPages - 2); visible.add(totalPages - 1); }
  const pages = [...visible].filter(page => page > 0 && page <= totalPages).sort((a, b) => a - b);
  const result: Array<number | string> = [];
  pages.forEach((page, index) => {
    if (index && page - pages[index - 1] > 1) result.push(`ellipsis-${pages[index - 1]}-${page}`);
    result.push(page);
  });
  return result;
}

export function CatalogPagination({ currentPage, totalPages, onChange }: { currentPage: number; totalPages: number; onChange: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return <nav className="catalog-pagination" aria-label="Phân trang tủ sách">
    <button className="pagination-arrow" disabled={currentPage === 1} onClick={() => onChange(currentPage - 1)} aria-label="Trang trước"><ChevronLeft/></button>
    <div className="pagination-pages">{items(currentPage, totalPages).map(item => typeof item === 'number'
      ? <button key={item} className={item === currentPage ? 'active' : ''} aria-current={item === currentPage ? 'page' : undefined} onClick={() => onChange(item)}>{item}</button>
      : <span key={item} aria-hidden="true">…</span>)}</div>
    <button className="pagination-arrow" disabled={currentPage === totalPages} onClick={() => onChange(currentPage + 1)} aria-label="Trang sau"><ChevronRight/></button>
  </nav>;
}
