import type { BookPage } from '../types/book';
import type { Book } from '../types/book';
export async function fetchBooks(q = '', category = '', limit = 24, page = 1): Promise<BookPage> {
  const search = new URLSearchParams();
  if (q.trim()) search.set('q', q.trim());
  if (category) search.set('category', category);
  search.set('limit', String(limit));
  search.set('page', String(page));
  const response = await fetch(`/api/books?${search.toString()}`);
  if (!response.ok) throw new Error('Không tải được sách. Hãy kiểm tra backend và PostgreSQL.');
  return response.json() as Promise<BookPage>;
}

export async function fetchBook(id: number): Promise<Book> {
  const response = await fetch(`/api/books/${id}`);
  if (!response.ok) throw new Error('Không tìm thấy sách');
  return response.json() as Promise<Book>;
}

export async function fetchRelatedBooks(id:number):Promise<Book[]> {
  const response=await fetch(`/api/books/${id}/related`);
  if(!response.ok) throw new Error('Không tải được sách liên quan');
  return response.json() as Promise<Book[]>;
}

export async function fetchBookQuotes(ids: number[]): Promise<{ items: Book[]; unavailableIds: number[] }> {
  const response = await fetch('/api/books/quotes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) });
  if (!response.ok) throw new Error('Không thể làm mới thông tin giỏ hàng');
  return response.json() as Promise<{ items: Book[]; unavailableIds: number[] }>;
}
