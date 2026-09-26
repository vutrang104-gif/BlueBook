import type { Book, Category, RecommendationResult } from '../types/book';
import type { AdminUser, Order, RecommendationStats, User } from '../types/app';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { credentials: 'include', headers: { 'Content-Type': 'application/json', ...init?.headers }, ...init });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(message || 'Không thể kết nối đến máy chủ');
  }
  return data as T;
}
export const api = {
  authConfig: () => request<{ clientId: string }>('/api/auth/config'),
  me: () => request<User>('/api/auth/me'),
  googleLogin: (credential: string) => request<User>('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }),
  login: (email: string, password: string) => request<User>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (name: string, email: string, password: string) => request<User>('/api/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  myOrders: () => request<Order[]>('/api/orders'),
  checkout: (body: { customerName: string; phone: string; address: string; note: string; items: { bookId: number; quantity: number }[] }) => request<Order>('/api/orders', { method: 'POST', body: JSON.stringify(body) }),
  recommendations: () => request<RecommendationResult>('/api/recommendations/me'),
  trackBookEvent: (bookId: number, eventType: 'view' | 'add_to_cart') => request<{ success: boolean }>('/api/recommendations/events', { method: 'POST', body: JSON.stringify({ bookId, eventType }) }),
  recommendationStats: () => request<RecommendationStats>('/api/recommendations/admin/stats'),
  dashboard: () => request<{ users: number; books: number; pending_orders: number; revenue: number }>('/api/admin/dashboard'),
  users: () => request<AdminUser[]>('/api/admin/users'),
  updateUser: (id: number, body: Pick<AdminUser, 'status'>) => request<AdminUser>(`/api/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  adminOrders: () => request<Order[]>('/api/admin/orders'),
  updateOrder: (id: number, status: 'approved' | 'rejected' | 'completed') => request<Order>(`/api/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  categories: () => request<Category[]>('/api/categories'),
  createCategory: (name: string) => request<Category>('/api/categories', { method: 'POST', body: JSON.stringify({ name }) }),
  deleteCategory: (id: number) => request(`/api/categories/${id}`, { method: 'DELETE' }),
  saveBook: (book: Omit<Book, 'id' | 'category'>, id?: number) => request<Book>(id ? `/api/books/${id}` : '/api/books', { method: id ? 'PATCH' : 'POST', body: JSON.stringify({ title: book.title, author: book.author, description: book.description, price: Number(book.price), stock: Number(book.stock), categorySlug: book.category_slug, imageUrls: book.images || [] }) }),
  deleteBook: (id: number) => request(`/api/books/${id}`, { method: 'DELETE' }),
  uploadImages: async (files: File[]) => {
    const body = new FormData(); files.forEach(file => body.append('files', file));
    const response = await fetch('/api/admin/uploads', { method: 'POST', credentials: 'include', body });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(', ') : data.message || 'Không thể tải ảnh');
    return data as { files: { url: string; name: string; size: number; type: string }[] };
  },
};
