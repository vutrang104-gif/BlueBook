import type { Book } from './book';

export interface User { id: number; email: string; name: string; avatarUrl: string | null; role: 'customer' | 'admin'; status: 'active' | 'disabled' }
export interface CartLine { book: Book; quantity: number }
export interface OrderItem { bookId: number | null; title: string; price: number; quantity: number }
export interface Order { id: number; user_id: number; customer_name: string; phone: string; address: string; note: string; total: number; status: 'pending' | 'approved' | 'rejected' | 'completed'; created_at: string; updated_at?: string; email: string; user_name: string; items: OrderItem[] }
export interface AdminUser { id: number; email: string; name: string; avatar_url: string | null; role: 'customer' | 'admin'; status: 'active' | 'disabled'; created_at: string; last_login_at: string }
export interface RecommendationStats {
  summary: { views: number; add_to_carts: number; orders: number; active_users: number; conversion_rate: number };
  top_categories: { name: string; views: number; add_to_carts: number; orders: number }[];
  top_books: { id: number; title: string; views: number; add_to_carts: number; orders: number }[];
}
