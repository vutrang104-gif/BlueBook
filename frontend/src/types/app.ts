import type { Book } from './book';
import type { ShippingStatus } from './shipping';

export interface User { id: number; email: string; name: string; avatarUrl: string | null; role: 'customer' | 'admin'; status: 'active' | 'disabled' }
export type VipTierCode='MEMBER'|'SILVER'|'GOLD'|'PLATINUM';
export interface VipTier {code:VipTierCode;name:string;level:number;minimumSpend:number;automaticDiscountPercent:number}
export interface Order { shipping_status?: ShippingStatus | null }
export interface VipMembership {currentTier:VipTier;eligibleSpend:number;nextTier:VipTier|null;amountToNextTier:number;tiers:VipTier[]}
export interface AccountProfile extends User { authProvider: 'local' | 'google'; createdAt: string; phone: string | null }
export interface Address { id: number; recipientName: string; phone: string; addressLine: string; ward: string; district: string; province: string; note: string; isDefault: boolean; createdAt: string; updatedAt: string }
export type AddressInput = Omit<Address, 'id' | 'createdAt' | 'updatedAt'>;
export interface CartLine { book: Book; quantity: number }
export interface Review { editCount:number;canEdit:boolean;editedAt?:string|null; id:number;bookId?:number;rating:number;comment:string|null;createdAt:string;updatedAt:string;userName?:string;avatarUrl?:string|null }
export interface ReviewPage {items:Review[];count:number;average:number;page:number;limit:number}
export interface ReviewState {eligible:boolean;review:Review|null}
export interface OrderItem { bookId: number | null; title: string; author?: string | null; price: number; quantity: number; grossLineTotal: number; promotionDiscountAmount:number;vipDiscountAmount:number;discountAmount: number; netLineTotal: number; imageUrl?:string|null;review?:Review|null }
export interface AppliedPromotion { code:string;name:string;discountType:'percentage'|'fixed';discountValue:number;maximumDiscount:number|null;minimumOrderAmount:number;scope:'order'|'book'|'category';eligibleAmount:number;discountAmount:number;evaluatedAt:string }
export interface VipOrderSnapshot {tierCode:string;tierName:string;tierLevel:number;discountPercent:number;discountAmount:number}
export interface PricingQuote { blukBalance:number;amountBeforeBluk:number;blukUsed:number;cashPayable:number; grossSubtotal:number;promotionDiscount:number;vipDiscount:number;totalDiscount:number;finalTotal:number;promotion:AppliedPromotion|null;vip:VipOrderSnapshot|null;items:Array<{bookId:number;title:string;unitPrice:number;quantity:number;grossLineTotal:number;promotionDiscountAmount:number;vipDiscountAmount:number;discountAmount:number;netLineTotal:number}> }
export interface VoucherAllowance {perUserLimit:number|null;usedByUser:number;remainingByUser:number|null}
export interface SavedVoucher extends VoucherAllowance { id:number;code:string;name:string;description:string;discountType:'percentage'|'fixed';discountValue:number;maximumDiscount:number|null;minimumOrderAmount:number;scope:'order'|'book'|'category';startAt:string;endAt:string;isActive:boolean;savedAt:string;status:'active'|'scheduled'|'expired'|'disabled'|'exhausted'|'user_exhausted' }
export interface UsedVoucher { id:number;promotionId:number;code:string;name:string;usedAt:string;orderId:number;orderStatus:Order['status'];discountAmount:number;finalTotal:number }
export type PromotionDiscovery = Omit<SavedVoucher,'isActive'|'savedAt'|'status'|keyof VoucherAllowance>&{status:'active'|'scheduled';minimumVipTier:Pick<VipTier,'code'|'name'|'level'>|null;eligibleVipTiers:VipTierCode[]|null};
export interface OrderHistory {id:number;from_status:Order['status']|null;to_status:Order['status'];reason:string|null;created_at:string;actor_name:string|null;actor_email:string|null}
export interface PaymentSummary{id:number;provider:'manual'|'payos';method:'cod'|'payos';amount:number;status:'unpaid'|'pending'|'paid'|'cancelled'|'expired'|'failed';checkoutUrl?:string|null;paidAt?:string|null;expiresAt?:string|null}
export interface Order { amount_before_bluk?:number;bluk_used?:number;bluk_status?:string;cash_payable?:number;cash_paid?:number; id: number; user_id: number; customer_name: string; phone: string; address: string; note: string; gross_subtotal:number;promotion_discount:number;vip_discount:number;total_discount:number;total: number; promotion:AppliedPromotion|null;vip:VipOrderSnapshot|null; status: 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled';payment_method?:'cod'|'payos'|null;payment_deadline_at?:string|null;payment?:PaymentSummary|null;cancellation_request?:{id:number;reason:string;status:'pending'|'approved'|'rejected';review_note?:string|null}|null;refund?:{id:number;amount:number;reason:string;status:string}|null; created_at: string; updated_at?: string; email: string; user_name: string; items: OrderItem[]; status_history?:OrderHistory[]; shipping_recipient_name?: string; shipping_phone?: string; shipping_address_line?: string; shipping_ward?: string; shipping_district?: string; shipping_province?: string; shipping_note?: string; cancelled_at?: string; cancel_reason?: string }
export interface RefundWallet{available_balance:number;reserved_balance:number;updated_at:string;transactions:{id:number;type:string;available_delta:number;reserved_delta:number;order_id:number|null;created_at:string}[];withdrawals:{id:number;amount:number;status:string;bank_name_snapshot:string;account_last4:string;account_holder_name_snapshot:string;requested_at:string;admin_note?:string|null}[]}
export interface BankAccount{id:number;bank_code:string;bank_name:string;account_number_masked:string;account_holder_name:string;is_default:boolean;created_at:string}
export interface AdminUser { id: number; email: string; name: string; avatar_url: string | null; role: 'customer' | 'admin'; status: 'active' | 'disabled'; created_at: string; last_login_at: string }
export interface RecommendationStats {
  summary: { views: number; add_to_carts: number; orders: number; active_users: number; conversion_rate: number };
  top_categories: { name: string; views: number; add_to_carts: number; orders: number }[];
  top_books: { id: number; title: string; views: number; add_to_carts: number; orders: number }[];
}

export interface VoucherCandidate extends Omit<SavedVoucher,"id"|"savedAt"> {promotionId:number;eligible:boolean;reasonCode:string|null;reasonMessage:string|null;estimatedSavings:number;perUserLimit:number|null;usedByUser:number;remainingByUser:number|null}
