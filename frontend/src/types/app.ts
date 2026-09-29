import type { Book } from './book';

export interface User { id: number; email: string; name: string; avatarUrl: string | null; role: 'customer' | 'admin'; status: 'active' | 'disabled' }
export interface AccountProfile extends User { authProvider: 'local' | 'google'; createdAt: string }
export interface Address { id: number; recipientName: string; phone: string; addressLine: string; ward: string; district: string; province: string; note: string; isDefault: boolean; createdAt: string; updatedAt: string }
export type AddressInput = Omit<Address, 'id' | 'createdAt' | 'updatedAt'>;
export interface CartLine { book: Book; quantity: number }
export interface OrderItem { bookId: number | null; title: string; price: number; quantity: number; imageUrl?:string|null }
export interface OrderHistory {id:number;from_status:Order['status']|null;to_status:Order['status'];reason:string|null;created_at:string;actor_name:string|null;actor_email:string|null}
export interface Order { id: number; user_id: number; customer_name: string; phone: string; address: string; note: string; total: number; status: 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled'; created_at: string; updated_at?: string; email: string; user_name: string; items: OrderItem[]; status_history?:OrderHistory[]; shipping_recipient_name?: string; shipping_phone?: string; shipping_address_line?: string; shipping_ward?: string; shipping_district?: string; shipping_province?: string; shipping_note?: string; cancelled_at?: string; cancel_reason?: string }
export interface AdminUser { id: number; email: string; name: string; avatar_url: string | null; role: 'customer' | 'admin'; status: 'active' | 'disabled'; created_at: string; last_login_at: string }
export interface RecommendationStats {
  summary: { views: number; add_to_carts: number; orders: number; active_users: number; conversion_rate: number };
  top_categories: { name: string; views: number; add_to_carts: number; orders: number }[];
  top_books: { id: number; title: string; views: number; add_to_carts: number; orders: number }[];
}
