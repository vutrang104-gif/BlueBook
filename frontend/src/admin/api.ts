import { responseError } from '../services/ApiError';
import type { Shipment } from '../types/shipping';
import type { CampaignCreative } from './types';
import type { Campaign, CampaignListQuery, CreateCampaignPayload, UpdateCampaignPayload } from './types';
import type { Order } from '../types/app';
import type { AuthorSummary } from '../types/book';
import type { AdminAuthor,AdminAuthorDetail,AdminBook,AdminCategory,AdminReview,AdminUserRow,AdminWithdrawal,DashboardData,InventoryHistory,InventoryPageData,Page,PromotionDetail,PromotionListResponse,RevenueData,SavePromotionPayload } from './types';

async function request<T>(url:string,init?:RequestInit):Promise<T>{
  const response=await fetch(url,{credentials:'include',headers:{'Content-Type':'application/json',...init?.headers},...init});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw responseError(data,response.status,'Không thể kết nối máy chủ');
  return data as T;
}
const qs=(params:Record<string,string|number|undefined>)=>{const q=new URLSearchParams();Object.entries(params).forEach(([k,v])=>{if(v!==undefined&&v!=='')q.set(k,String(v))});return q.toString()};
export const adminApi={
  orderShipment:(id:number,signal?:AbortSignal)=>request<Shipment>(`/api/admin/orders/${id}/shipment`,{signal}),
  createOrderShipment:(id:number)=>request<Shipment>(`/api/admin/orders/${id}/shipment`,{method:'POST'}),
  campaignCreatives:(params:{type?:string;placement?:string;bookId?:number}={})=>request<CampaignCreative[]>(`/api/admin/campaign-creatives?${qs(params)}`),
  listCampaigns:(params:CampaignListQuery={})=>request<Page<Campaign>>(`/api/admin/campaigns?${qs({...params})}`),
  getCampaign:(id:number)=>request<Campaign>(`/api/admin/campaigns/${id}`),
  createCampaign:(body:CreateCampaignPayload)=>request<Campaign>('/api/admin/campaigns',{method:'POST',body:JSON.stringify(body)}),
  updateCampaign:(id:number,body:UpdateCampaignPayload)=>request<Campaign>(`/api/admin/campaigns/${id}`,{method:'PATCH',body:JSON.stringify(body)}),
  publishCampaign:(id:number)=>request<Campaign>(`/api/admin/campaigns/${id}/publish`,{method:'POST'}),
  cancelCampaign:(id:number)=>request<Campaign>(`/api/admin/campaigns/${id}/cancel`,{method:'POST'}),
  endCampaign:(id:number)=>request<Campaign>(`/api/admin/campaigns/${id}/end`,{method:'POST'}),
  archiveCampaign:(id:number)=>request<Campaign>(`/api/admin/campaigns/${id}/archive`,{method:'POST'}),
  dashboard:(days=7)=>request<DashboardData>(`/api/admin/dashboard?days=${days}`),
  books:(params:Record<string,string|number|undefined>)=>request<Page<AdminBook>>(`/api/admin/books?${qs(params)}`),
  searchAuthors:(search:string,limit=20)=>request<Page<AuthorSummary>>(`/api/authors?${qs({search,limit})}`),
  authors:(params:Record<string,string|number|undefined>)=>request<Page<AdminAuthor>>(`/api/admin/authors?${qs(params)}`),
  author:(id:number)=>request<AdminAuthorDetail>(`/api/admin/authors/${id}`),
  createAuthor:(body:{name:string;bio?:string;avatarUrl?:string})=>request<AdminAuthor&{was_existing?:boolean}>('/api/admin/authors',{method:'POST',body:JSON.stringify(body)}),
  updateAuthor:(id:number,body:{name?:string;bio?:string;avatarUrl?:string})=>request<AdminAuthor>(`/api/admin/authors/${id}`,{method:'PATCH',body:JSON.stringify(body)}),
  setAuthorActive:(id:number,isActive:boolean)=>request(`/api/admin/authors/${id}/availability`,{method:'PATCH',body:JSON.stringify({isActive})}),
  setBookActive:(id:number,isActive:boolean)=>request(`/api/admin/books/${id}/availability`,{method:'PATCH',body:JSON.stringify({isActive})}),
  saveBook:(book:{title:string;author_ids:number[];description:string;price:number;category_slug:string;images:string[]},id?:number)=>request<AdminBook>(id?`/api/books/${id}`:'/api/books',{method:id?'PATCH':'POST',body:JSON.stringify({title:book.title,authorIds:book.author_ids,description:book.description,price:Number(book.price),categorySlug:book.category_slug,imageUrls:book.images})}),
  uploadImages:async(files:File[])=>{const body=new FormData();files.forEach(file=>body.append('files',file));const response=await fetch('/api/admin/uploads',{method:'POST',credentials:'include',body});const data=await response.json().catch(()=>({}));if(!response.ok)throw responseError(data,response.status,'Không thể tải ảnh');return data as {files:{url:string;name:string;size:number;type:string}[]}},
  categories:(params:Record<string,string|number|undefined>={})=>request<Page<AdminCategory>>(`/api/admin/categories?${qs(params)}`),
  createCategory:(name:string)=>request<AdminCategory>('/api/categories',{method:'POST',body:JSON.stringify({name})}),
  renameCategory:(id:number,name:string)=>request(`/api/admin/categories/${id}`,{method:'PATCH',body:JSON.stringify({name})}),
  setCategoryActive:(id:number,isActive:boolean)=>request(`/api/admin/categories/${id}/availability`,{method:'PATCH',body:JSON.stringify({isActive})}),
  inventory:(params:Record<string,string|number|undefined>)=>request<InventoryPageData>(`/api/admin/inventory?${qs(params)}`),
  inventoryHistory:(id:number,page=1)=>request<InventoryHistory>(`/api/admin/inventory/${id}/history?${qs({page})}`),
  adjustStock:(id:number,delta:number,operation:'restock'|'manual_adjustment',reason:string)=>request(`/api/admin/inventory/${id}/adjust`,{method:'PATCH',body:JSON.stringify({delta,operation,reason})}),
  setThreshold:(id:number,threshold:number)=>request(`/api/admin/inventory/${id}/threshold`,{method:'PATCH',body:JSON.stringify({threshold})}),
  orders:(params:Record<string,string|number|undefined>)=>request<Page<Order>>(`/api/admin/orders?${qs(params)}`),
  order:(id:number)=>request<Order>(`/api/admin/orders/${id}`),
  updateOrder:(id:number,status:string,reason='')=>request<Order>(`/api/admin/orders/${id}`,{method:'PATCH',body:JSON.stringify({status,reason})}),
  reviewCancellation:(id:number,approve:boolean,note='')=>request(`/api/admin/cancellation-requests/${id}`,{method:'PATCH',body:JSON.stringify({approve,note})}),
  users:(params:Record<string,string|number|undefined>)=>request<Page<AdminUserRow>>(`/api/admin/users?${qs(params)}`),
  user:(id:number)=>request<AdminUserRow&{addresses:unknown[];recent_orders:unknown[]}>(`/api/admin/users/${id}`),
  updateUser:(id:number,body:{status?:string;name?:string;avatarUrl?:string})=>request(`/api/admin/users/${id}`,{method:'PATCH',body:JSON.stringify(body)}),
  resetPassword:(id:number,password:string)=>request(`/api/admin/users/${id}/reset-password`,{method:'PATCH',body:JSON.stringify({password})}),
  revenue:(from:string,to:string)=>request<RevenueData>(`/api/admin/revenue?${qs({from,to})}`),
  reviews:(params:Record<string,string|number|undefined>={})=>request<Page<AdminReview>>(`/api/admin/reviews?${qs(params)}`),
  setReviewVisibility:(id:number,isHidden:boolean)=>request<{id:number;isHidden:boolean;editCount:number}>(`/api/admin/reviews/${id}/visibility`,{method:'PATCH',body:JSON.stringify({isHidden})}),
  deleteReview:(id:number)=>request<{success:boolean}>(`/api/admin/reviews/${id}`,{method:'DELETE'}),
  promotions:(params:Record<string,string|number|undefined>)=>request<PromotionListResponse>(`/api/admin/promotions?${qs(params)}`),
  promotion:(id:number)=>request<PromotionDetail>(`/api/admin/promotions/${id}`),
  createPromotion:(body:SavePromotionPayload)=>request<PromotionDetail>('/api/admin/promotions',{method:'POST',body:JSON.stringify(body)}),
  updatePromotion:(id:number,body:SavePromotionPayload)=>request<PromotionDetail>(`/api/admin/promotions/${id}`,{method:'PATCH',body:JSON.stringify(body)}),
  setPromotionActive:(id:number,isActive:boolean)=>request<PromotionDetail>(`/api/admin/promotions/${id}/availability`,{method:'PATCH',body:JSON.stringify({isActive})}),
  withdrawals:()=>request<AdminWithdrawal[]>('/api/admin/withdrawals'),reviewWithdrawal:(id:number,status:'completed'|'rejected',note='',bankReference='')=>request(`/api/admin/withdrawals/${id}`,{method:'PATCH',body:JSON.stringify({status,note,bankReference})}),
};
