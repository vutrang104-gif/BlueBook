import type { VoucherCandidate } from '../types/app';
import { queryOptions } from '@tanstack/react-query';
import { invalidateAfter, queryClient, queryKeys } from './queryClient';
import { request } from './httpClient';
export { request } from './httpClient';
import type { Shipment } from '../types/shipping';
import type { Book,Category,RecommendationResult } from '../types/book';
import type { AccountProfile,Address,AddressInput,BankAccount,Order,PaymentSummary,PricingQuote,PromotionDiscovery,RecommendationStats,RefundWallet,Review,ReviewPage,ReviewState,SavedVoucher,UsedVoucher,User,VipMembership } from '../types/app';

export const categoriesQuery = () => queryOptions({
  queryKey: queryKeys.categories,
  staleTime: 15 * 60_000,
  gcTime: 20 * 60_000,
  queryFn: ({ signal }) => request<Category[]>('/api/categories', { signal }),
});

export const promotionsQuery = () => queryOptions({
  queryKey: queryKeys.promotions,
  staleTime: 30_000,
  queryFn: ({ signal }) => request<PromotionDiscovery[]>('/api/promotions/discover', { signal }),
});

export const savedVouchersQuery = (userId: number | undefined) => queryOptions({
  queryKey: [...queryKeys.vouchers, userId, 'saved'],
  enabled: userId !== undefined,
  staleTime: 30_000,
  queryFn: ({ signal }) => request<SavedVoucher[]>('/api/account/vouchers', { signal, cache: 'no-store' }),
});

export const usedVouchersQuery = (userId: number | undefined) => queryOptions({
  queryKey: [...queryKeys.vouchers, userId, 'used'],
  enabled: userId !== undefined,
  staleTime: 30_000,
  queryFn: ({ signal }) => request<UsedVoucher[]>('/api/account/vouchers/used', { signal, cache: 'no-store' }),
});

export const recommendationsQuery = (userId: number | undefined) => queryOptions({
  queryKey: [...queryKeys.recommendations, userId],
  enabled: userId !== undefined,
  staleTime: 5 * 60_000,
  queryFn: ({ signal }) => request<RecommendationResult>('/api/recommendations/me', { signal, cache: 'no-store' }),
});

export const membershipQuery = (userId: number | undefined) => queryOptions({
  queryKey: [...queryKeys.membership, userId],
  enabled: userId !== undefined,
  staleTime: 30_000,
  queryFn: ({ signal }) => request<VipMembership>('/api/vip/me', { signal, cache: 'no-store' }),
});

export const bookReviewsQuery = (bookId: number, page: number) => queryOptions({
  queryKey: [...queryKeys.reviews, bookId, page],
  staleTime: 60_000,
  queryFn: ({ signal }) => request<ReviewPage>(`/api/reviews/books/${bookId}?page=${page}`, { signal }),
});

export const ordersQuery = (userId: number | undefined) => queryOptions({
  queryKey: [...queryKeys.orders, userId],
  enabled: userId !== undefined,
  staleTime: 15_000,
  queryFn: ({ signal }) => request<Order[]>('/api/orders', { signal, cache: 'no-store' }),
});

export const recommendationStatsQuery = (userId: number | undefined) => queryOptions({
  queryKey: [...queryKeys.dashboard, userId, 'recommendations'],
  enabled: userId !== undefined,
  staleTime: 30_000,
  queryFn: ({ signal }) => request<RecommendationStats>('/api/recommendations/admin/stats', { signal, cache: 'no-store' }),
});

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
  myOrders:()=>request<Order[]>('/api/orders'),orderDetail:(id:number)=>request<Order>(`/api/orders/${id}`),cancelOrder:(id:number,reason='')=>invalidateAfter(request<Order>(`/api/orders/${id}/cancel`,{method:'PATCH',body:JSON.stringify({reason})}),queryKeys.books,queryKeys.vouchers,queryKeys.promotions,queryKeys.recommendations,queryKeys.membership,queryKeys.orders,queryKeys.dashboard),
  bookReviews:(bookId:number,page=1)=>queryClient.fetchQuery(bookReviewsQuery(bookId,page)),reviewState:(bookId:number)=>request<ReviewState>(`/api/reviews/books/${bookId}/me`),
  createReview:(bookId:number,rating:number,comment:string)=>invalidateAfter(request<Review>(`/api/reviews/books/${bookId}`,{method:'POST',body:JSON.stringify({rating,comment})}),queryKeys.books,queryKeys.reviews,queryKeys.orders),
  updateReview:(id:number,rating:number,comment:string)=>invalidateAfter(request<Review>(`/api/reviews/${id}`,{method:'PATCH',body:JSON.stringify({rating,comment})}),queryKeys.books,queryKeys.reviews,queryKeys.orders),
  deleteReview:(id:number)=>invalidateAfter(request<{success:boolean}>(`/api/reviews/${id}`,{method:'DELETE'}),queryKeys.books,queryKeys.reviews,queryKeys.orders),
  voucherCandidates:(items:{bookId:number;quantity:number}[])=>request<VoucherCandidate[]>('/api/orders/voucher-candidates',{method:'POST',body:JSON.stringify({items})}),
  quoteOrder:(body:{useBluk?:boolean;items:{bookId:number;quantity:number}[];voucherCode?:string})=>request<PricingQuote>('/api/orders/quote',{method:'POST',body:JSON.stringify(body)}),
  checkout:(body:{useBluk?:boolean;idempotencyKey:string;paymentMethod:'cod'|'payos';addressId?:number;voucherCode?:string;recipientName?:string;phone?:string;addressLine?:string;ward?:string;district?:string;province?:string;shippingNote?:string;note:string;items:{bookId:number;quantity:number}[]})=>invalidateAfter(request<Order&{payment?:PaymentSummary}>('/api/orders',{method:'POST',body:JSON.stringify(body)}),queryKeys.books,queryKeys.vouchers,queryKeys.promotions,queryKeys.recommendations,queryKeys.membership,queryKeys.orders,queryKeys.dashboard),
  paymentStatus:(id:number)=>request<{orderStatus:Order['status'];paymentMethod:string;paymentDeadlineAt:string|null;payment:PaymentSummary|null}>(`/api/payments/orders/${id}/status`),retryPayment:(id:number)=>request<PaymentSummary>(`/api/payments/orders/${id}/retry`,{method:'POST'}),requestCancellation:(id:number,reason:string)=>invalidateAfter(request(`/api/orders/${id}/cancellation-requests`,{method:'POST',body:JSON.stringify({reason})}),queryKeys.orders,queryKeys.dashboard),
  refundWallet:()=>request<RefundWallet>('/api/refunds'),bankAccounts:()=>request<BankAccount[]>('/api/refunds/bank-accounts'),addBankAccount:(body:{bankCode:string;bankName:string;accountNumber:string;accountHolderName:string;isDefault?:boolean})=>request<BankAccount>('/api/refunds/bank-accounts',{method:'POST',body:JSON.stringify(body)}),setDefaultBank:(id:number)=>request(`/api/refunds/bank-accounts/${id}/default`,{method:'PATCH'}),deleteBank:(id:number)=>request(`/api/refunds/bank-accounts/${id}`,{method:'DELETE'}),withdraw:(amount:number,bankAccountId:number)=>request('/api/refunds/withdrawals',{method:'POST',body:JSON.stringify({amount,bankAccountId})}),
  accountProfile:()=>request<AccountProfile>('/api/account/profile'),updateProfile:(name:string, phone?:string)=>request<AccountProfile>('/api/account/profile',{method:'PATCH',body:JSON.stringify({name,phone})}),
  vipMembership:()=>request<VipMembership>('/api/vip/me'),
  savedVouchers:()=>request<SavedVoucher[]>('/api/account/vouchers'),saveVoucher:(code:string)=>invalidateAfter(request<{saved:boolean;promotionId:number;code:string}>('/api/account/vouchers',{method:'POST',body:JSON.stringify({code})}),queryKeys.vouchers),removeSavedVoucher:(promotionId:number)=>invalidateAfter(request<{saved:boolean;promotionId:number}>(`/api/account/vouchers/${promotionId}`,{method:'DELETE'}),queryKeys.vouchers),
  usedVouchers:()=>request<UsedVoucher[]>('/api/account/vouchers/used'),
  changePassword:(currentPassword:string,newPassword:string)=>request<{success:boolean}>('/api/account/change-password',{method:'POST',body:JSON.stringify({currentPassword,newPassword})}),
  addresses:()=>request<Address[]>('/api/addresses'),createAddress:(body:AddressInput)=>request<Address>('/api/addresses',{method:'POST',body:JSON.stringify(body)}),
  updateAddress:(id:number,body:Partial<AddressInput>)=>request<Address>(`/api/addresses/${id}`,{method:'PATCH',body:JSON.stringify(body)}),deleteAddress:(id:number)=>request<{success:boolean}>(`/api/addresses/${id}`,{method:'DELETE'}),setDefaultAddress:(id:number)=>request<Address>(`/api/addresses/${id}/default`,{method:'PATCH'}),
  uploadAvatar:(file:File)=>{const body=new FormData();body.append('file',file);return request<AccountProfile>('/api/account/avatar',{method:'POST',body},{fallbackMessage:'Không thể tải ảnh'})},
  recommendations:()=>request<RecommendationResult>('/api/recommendations/me'),trackBookEvent:(bookId:number,eventType:'view'|'add_to_cart')=>request<{success:boolean}>('/api/recommendations/events',{method:'POST',body:JSON.stringify({bookId,eventType})}),recommendationStats:()=>request<RecommendationStats>('/api/recommendations/admin/stats'),
  categories:()=>queryClient.fetchQuery(categoriesQuery()),
  discoverPromotions:()=>request<PromotionDiscovery[]>('/api/promotions/discover'),
};
