import type { BookPage } from '../types/book';
import type { Book } from '../types/book';
import { request } from './httpClient';
import { queryOptions } from '@tanstack/react-query';
import { queryClient, queryKeys } from './queryClient';
export type CatalogSort = 'newest' | 'bestselling' | 'price_asc' | 'price_desc';
type CatalogFilters = { sort?: CatalogSort; belowPrice?: number; minPrice?: number; maxPrice?: number };

export function bookListQuery(q = '', category = '', limit = 24, page = 1, filters?: CatalogFilters) {
  const search = new URLSearchParams();
  if (q.trim()) search.set('q', q.trim());
  if (category) search.set('category', category);
  search.set('limit', String(limit));
  search.set('page', String(page));
  if (filters?.sort) search.set('sort', filters.sort);
  if (filters?.belowPrice !== undefined) search.set('belowPrice', String(filters.belowPrice));
  if (filters?.minPrice !== undefined) search.set('minPrice', String(filters.minPrice));
  if (filters?.maxPrice !== undefined) search.set('maxPrice', String(filters.maxPrice));
  const query = search.toString();
  return queryOptions({
    queryKey: [...queryKeys.books, 'list', query],
    staleTime: 2 * 60_000,
    queryFn: ({ signal }) => request<BookPage>(`/api/books?${query}`, { signal }, { fallbackMessage: 'Không tải được sách. Hãy kiểm tra backend và PostgreSQL.', useResponseMessage: false }),
  });
}

export function fetchBooks(...args: Parameters<typeof bookListQuery>) {
  return queryClient.fetchQuery(bookListQuery(...args));
}

export function bookDetailQuery(id: number) {
  return queryOptions({
    queryKey: [...queryKeys.books, 'detail', id],
    staleTime: 60_000,
    queryFn: ({ signal }) => request<Book>(`/api/books/${id}`, { signal }, { fallbackMessage: status => status === 404 ? 'Không tìm thấy sách' : 'Chưa tải được thông tin sách', useResponseMessage: false }),
  });
}

export function relatedBooksQuery(id: number) {
  return queryOptions({
    queryKey: [...queryKeys.books, 'related', id],
    staleTime: 60_000,
    queryFn: ({ signal }) => request<Book[]>(`/api/books/${id}/related`, { signal }, { fallbackMessage: 'Không tải được sách liên quan', useResponseMessage: false }),
  });
}

export function fetchBookQuotes(ids: number[]) {
  return request<{ items: Book[]; unavailableIds: number[] }>('/api/books/quotes', { method: 'POST', body: JSON.stringify({ ids }) }, { fallbackMessage: 'Không thể làm mới thông tin giỏ hàng', useResponseMessage: false });
}
