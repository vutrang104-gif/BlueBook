import type { VoucherCandidate } from '../types/app';
import { responseError } from './ApiError';
import type { Shipment } from '../types/shipping';
import type { Book,Category,RecommendationResult } from '../types/book';
import type { AccountProfile,Address,AddressInput,BankAccount,Order,PaymentSummary,PricingQuote,PromotionDiscovery,RecommendationStats,RefundWallet,Review,ReviewPage,ReviewState,SavedVoucher,UsedVoucher,User,VipMembership } from '../types/app';

export async function request<T>(url:string,init?:RequestInit):Promise<T>{
  const response=await fetch(url,{credentials:'include',headers:{'Content-Type':'application/json',...init?.headers},...init});
  if(response.status===204)return undefined as T;
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw responseError(data,response.status,'Không thể kết nối đến máy chủ');
  return data as T;
}
export const api={
  savedBooks:(signal?:AbortSignal)=>request<Book[]>('/api/account/saved-books',{signal}),
  saveBook:(id:number)=>request<Book>(`/api/account/saved-books/${id}`,{method:'PUT'}),
  removeSavedBook:(id:number)=>request<void>(`/api/account/saved-books/${id}`,{method:'DELETE'}),
  orderShipping:(id:number,signal?:AbortSignal)=>request<Shipment>(`/api/orders/${id}/shipping`,{signal}),
  authConfig:()=>request<{clientId:string}>('/api/auth/config'),me:()=>request<User>('/api/auth/me'),
  googleLogin:(credential:string)=>request<User>('/api/auth/google',{method:'POST',body:JSON.stringify({credential})}),
  login:(email:string,password:string)=>request<User>('/api/auth/login',{method:'POST',body:JSON.stringify({email,password})}),
  register:(name:string,email:string,password:string)=>request<User>('/api/auth/register',{method:'POST',body:JSON.stringify({name,email,password})}),
  requestPasswordReset:(email:string)=>request<{accepted:boolean}>('/api/auth/password-reset/request',{method:'POST',body:JSON.stringify({email})}),
  completePasswordReset:(token:string,password:string)=>request<{success:boolean}>('/api/auth/password-reset/complete',{method:'POST',body:JSON.stringify({token,password})}),
  logout:()=>request('/api/auth/logout',{method:'POST'}),
  myOrders:()=>request<Order[]>('/api/orders'),orderDetail:(id:number)=>request<Order>(`/api/orders/${id}`),cancelOrder:(id:number,reason='')=>request<Order>(`/api/orders/${id}/cancel`,{method:'PATCH',body:JSON.stringify({reason})}),
  bookReviews:(bookId:number,page=1)=>request<ReviewPage>(`/api/reviews/books/${bookId}?page=${page}`),reviewState:(bookId:number)=>request<ReviewState>(`/api/reviews/books/${bookId}/me`),
  createReview:(bookId:number,rating:number,comment:string)=>request<Review>(`/api/reviews/books/${bookId}`,{method:'POST',body:JSON.stringify({rating,comment})}),
  updateReview:(id:number,rating:number,comment:string)=>request<Review>(`/api/reviews/${id}`,{method:'PATCH',body:JSON.stringify({rating,comment})}),
  deleteReview:(id:number)=>request<{success:boolean}>(`/api/reviews/${id}`,{method:'DELETE'}),
  voucherCandidates:(items:{bookId:number;quantity:number}[])=>request<VoucherCandidate[]>('/api/orders/voucher-candidates',{method:'POST',body:JSON.stringify({items})}),
  quoteOrder:(body:{useBluk?:boolean;items:{bookId:number;quantity:number}[];voucherCode?:string})=>request<PricingQuote>('/api/orders/quote',{method:'POST',body:JSON.stringify(body)}),
  checkout:(body:{useBluk?:boolean;idempotencyKey:string;paymentMethod:'cod'|'payos';addressId?:number;voucherCode?:string;recipientName?:string;phone?:string;addressLine?:string;ward?:string;district?:string;province?:string;shippingNote?:string;note:string;items:{bookId:number;quantity:number}[]})=>request<Order&{payment?:PaymentSummary}>('/api/orders',{method:'POST',body:JSON.stringify(body)}),
  paymentStatus:(id:number)=>request<{orderStatus:Order['status'];paymentMethod:string;paymentDeadlineAt:string|null;payment:PaymentSummary|null}>(`/api/payments/orders/${id}/status`),retryPayment:(id:number)=>request<PaymentSummary>(`/api/payments/orders/${id}/retry`,{method:'POST'}),requestCancellation:(id:number,reason:string)=>request(`/api/orders/${id}/cancellation-requests`,{method:'POST',body:JSON.stringify({reason})}),
  refundWallet:()=>request<RefundWallet>('/api/refunds'),bankAccounts:()=>request<BankAccount[]>('/api/refunds/bank-accounts'),addBankAccount:(body:{bankCode:string;bankName:string;accountNumber:string;accountHolderName:string;isDefault?:boolean})=>request<BankAccount>('/api/refunds/bank-accounts',{method:'POST',body:JSON.stringify(body)}),setDefaultBank:(id:number)=>request(`/api/refunds/bank-accounts/${id}/default`,{method:'PATCH'}),deleteBank:(id:number)=>request(`/api/refunds/bank-accounts/${id}`,{method:'DELETE'}),withdraw:(amount:number,bankAccountId:number)=>request('/api/refunds/withdrawals',{method:'POST',body:JSON.stringify({amount,bankAccountId})}),
  accountProfile:()=>request<AccountProfile>('/api/account/profile'),updateProfile:(name:string, phone?:string)=>request<AccountProfile>('/api/account/profile',{method:'PATCH',body:JSON.stringify({name,phone})}),
  vipMembership:()=>request<VipMembership>('/api/vip/me'),
  savedVouchers:()=>request<SavedVoucher[]>('/api/account/vouchers'),saveVoucher:(code:string)=>request<{saved:boolean;promotionId:number;code:string}>('/api/account/vouchers',{method:'POST',body:JSON.stringify({code})}),removeSavedVoucher:(promotionId:number)=>request<{saved:boolean;promotionId:number}>(`/api/account/vouchers/${promotionId}`,{method:'DELETE'}),
  usedVouchers:()=>request<UsedVoucher[]>('/api/account/vouchers/used'),
  changePassword:(currentPassword:string,newPassword:string)=>request<{success:boolean}>('/api/account/change-password',{method:'POST',body:JSON.stringify({currentPassword,newPassword})}),
  addresses:()=>request<Address[]>('/api/addresses'),createAddress:(body:AddressInput)=>request<Address>('/api/addresses',{method:'POST',body:JSON.stringify(body)}),
  updateAddress:(id:number,body:Partial<AddressInput>)=>request<Address>(`/api/addresses/${id}`,{method:'PATCH',body:JSON.stringify(body)}),deleteAddress:(id:number)=>request<{success:boolean}>(`/api/addresses/${id}`,{method:'DELETE'}),setDefaultAddress:(id:number)=>request<Address>(`/api/addresses/${id}/default`,{method:'PATCH'}),
  uploadAvatar:async(file:File)=>{const body=new FormData();body.append('file',file);const response=await fetch('/api/account/avatar',{method:'POST',credentials:'include',body});const data=await response.json().catch(()=>({}));if(!response.ok)throw responseError(data,response.status,'Không thể tải ảnh');return data as AccountProfile},
  recommendations:()=>request<RecommendationResult>('/api/recommendations/me'),trackBookEvent:(bookId:number,eventType:'view'|'add_to_cart')=>request<{success:boolean}>('/api/recommendations/events',{method:'POST',body:JSON.stringify({bookId,eventType})}),recommendationStats:()=>request<RecommendationStats>('/api/recommendations/admin/stats'),
  categories:()=>request<Category[]>('/api/categories'),
  discoverPromotions:()=>request<PromotionDiscovery[]>('/api/promotions/discover'),
};
