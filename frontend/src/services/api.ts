import type { Category,RecommendationResult } from '../types/book';
import type { AccountProfile,Address,AddressInput,Order,RecommendationStats,User } from '../types/app';

async function request<T>(url:string,init?:RequestInit):Promise<T>{
  const response=await fetch(url,{credentials:'include',headers:{'Content-Type':'application/json',...init?.headers},...init});
  if(response.status===204)return undefined as T;
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(Array.isArray(data.message)?data.message.join(', '):data.message||'Không thể kết nối đến máy chủ');
  return data as T;
}
export const api={
  authConfig:()=>request<{clientId:string}>('/api/auth/config'),me:()=>request<User>('/api/auth/me'),
  googleLogin:(credential:string)=>request<User>('/api/auth/google',{method:'POST',body:JSON.stringify({credential})}),
  login:(email:string,password:string)=>request<User>('/api/auth/login',{method:'POST',body:JSON.stringify({email,password})}),
  register:(name:string,email:string,password:string)=>request<User>('/api/auth/register',{method:'POST',body:JSON.stringify({name,email,password})}),
  logout:()=>request('/api/auth/logout',{method:'POST'}),
  myOrders:()=>request<Order[]>('/api/orders'),orderDetail:(id:number)=>request<Order>(`/api/orders/${id}`),cancelOrder:(id:number,reason='')=>request<Order>(`/api/orders/${id}/cancel`,{method:'PATCH',body:JSON.stringify({reason})}),
  checkout:(body:{idempotencyKey:string;addressId?:number;recipientName?:string;phone?:string;addressLine?:string;ward?:string;district?:string;province?:string;shippingNote?:string;note:string;items:{bookId:number;quantity:number}[]})=>request<Order>('/api/orders',{method:'POST',body:JSON.stringify(body)}),
  accountProfile:()=>request<AccountProfile>('/api/account/profile'),updateProfile:(name:string)=>request<AccountProfile>('/api/account/profile',{method:'PATCH',body:JSON.stringify({name})}),
  changePassword:(currentPassword:string,newPassword:string)=>request<{success:boolean}>('/api/account/change-password',{method:'POST',body:JSON.stringify({currentPassword,newPassword})}),
  addresses:()=>request<Address[]>('/api/addresses'),createAddress:(body:AddressInput)=>request<Address>('/api/addresses',{method:'POST',body:JSON.stringify(body)}),
  updateAddress:(id:number,body:Partial<AddressInput>)=>request<Address>(`/api/addresses/${id}`,{method:'PATCH',body:JSON.stringify(body)}),deleteAddress:(id:number)=>request<{success:boolean}>(`/api/addresses/${id}`,{method:'DELETE'}),setDefaultAddress:(id:number)=>request<Address>(`/api/addresses/${id}/default`,{method:'PATCH'}),
  uploadAvatar:async(file:File)=>{const body=new FormData();body.append('file',file);const response=await fetch('/api/account/avatar',{method:'POST',credentials:'include',body});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(Array.isArray(data.message)?data.message.join(', '):data.message||'Không thể tải ảnh');return data as AccountProfile},
  recommendations:()=>request<RecommendationResult>('/api/recommendations/me'),trackBookEvent:(bookId:number,eventType:'view'|'add_to_cart')=>request<{success:boolean}>('/api/recommendations/events',{method:'POST',body:JSON.stringify({bookId,eventType})}),recommendationStats:()=>request<RecommendationStats>('/api/recommendations/admin/stats'),
  categories:()=>request<Category[]>('/api/categories'),
};
