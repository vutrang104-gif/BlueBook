import type { BookPage } from '../types/book';
export async function fetchBooks(q = '', category = '', limit = 24): Promise<BookPage> {
  const search = new URLSearchParams();
  if (q.trim()) search.set('q', q.trim());
  if (category) search.set('category', category);
  search.set('limit', String(limit));
  const response = await fetch(`/api/books?${search.toString()}`);
  if (!response.ok) throw new Error('Không tải được sách. Hãy kiểm tra backend và PostgreSQL.');
  return response.json() as Promise<BookPage>;
}
