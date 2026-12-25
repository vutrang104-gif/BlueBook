import type { Book } from '../types/book';
import type { Order, VipTierCode } from '../types/app';

export type Page<T>={items:T[];total:number;page:number;limit:number};
export type CampaignType = 'PRODUCT_LAUNCH' | 'MINIGAME';
export type CampaignPlacement = 'HOME_CINEMATIC' | 'REWARDS_MINIGAME';
export interface CampaignCreative {
  key:string;label:string;description:string;campaignType:CampaignType;placement:CampaignPlacement;
  compatibilityMode:'GENERIC'|'BOOK_SPECIFIC';enabled:boolean;compatible:boolean|null;
  compatibilityStatus:'COMPATIBLE'|'INCOMPATIBLE'|'NOT_IMPLEMENTED';
  incompatibilityReason:string|null;compatibilityNote:string|null;
}
export type CampaignManagementStatus = 'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'ARCHIVED';
export type CampaignEffectiveStatus = 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'ENDED' | 'CANCELLED' | 'ARCHIVED';
export type CampaignBook = Pick<Book, 'id' | 'title' | 'image_url' | 'stock' | 'release_status' | 'release_at' | 'is_active' | 'category_is_active' | 'is_upcoming' | 'is_purchasable'>;
export interface ProductLaunchConfig { bookId:number;creativeKey:string;reminderEnabled:boolean; }
export interface Campaign {
  id:number;code:string;name:string;type:CampaignType;placement:CampaignPlacement;
  managementStatus:CampaignManagementStatus;effectiveStatus:CampaignEffectiveStatus;
  startAt:string;endAt:string;displayConfig:Record<string,unknown>;createdBy:number;createdAt:string;updatedAt:string;
  bookId:number|null;creativeKey:string|null;creativeLabel?:string|null;reminderEnabled:boolean|null;book:CampaignBook|null;
}
export interface CreateCampaignPayload extends ProductLaunchConfig {
  code:string;name:string;type:'PRODUCT_LAUNCH';placement:'HOME_CINEMATIC';startAt:string;endAt:string;
  displayConfig?:Record<string,unknown>;
}
export type UpdateCampaignPayload = Partial<CreateCampaignPayload>;
export interface CampaignListQuery {
  q?:string;effectiveStatus?:CampaignEffectiveStatus|'';type?:CampaignType|'';page?:number;limit?:number;
}
export type AdminBook=Book&{is_active:boolean;created_at:string;low_stock_threshold:number};
export type InventoryRow={id:number;title:string;author:string;stock:number;low_stock_threshold:number;is_active:boolean;category:string;category_slug:string;stock_status:'in_stock'|'low'|'out'};
export type InventoryPageData=Page<InventoryRow>&{summary:{total_books:number;total_units:number;low_stock:number;out_of_stock:number}};
export type InventoryMovement={id:number;delta:number;stock_before:number|null;stock_after:number|null;source:string;reason:string;related_order_id:number|null;created_at:string;actor_name:string|null};
export type InventoryHistory=Page<InventoryMovement>&{book:{id:number;title:string;stock:number;low_stock_threshold:number}};
export type AdminAuthor={id:number;name:string;slug:string;avatar_url:string|null;bio:string;is_active:boolean;book_count:number;units_sold:number;completed_revenue:number;created_at:string;updated_at:string};
export type AdminAuthorDetail=AdminAuthor&{books:{id:number;title:string;is_active:boolean;stock:number}[]};
export type AdminCategory={id:number;name:string;slug:string;is_active:boolean;active_book_count:number;book_count:number;units_sold:number;completed_revenue:number;created_at:string;updated_at:string};
export type AdminUserRow={id:number;email:string;name:string;avatar_url:string|null;auth_provider:'local'|'google';role:'customer'|'admin';status:'active'|'disabled';created_at:string;last_login_at:string;order_count:number;completed_spend:number;vip_tier:'MEMBER'|'SILVER'|'GOLD'|'PLATINUM'|null;eligible_spend:number|null};
export type ChartPoint={day:string;value:number};
export type DashboardData={customers:number;active_books:number;pending_orders:number;approved_orders:number;low_stock_books:number;pending_withdrawals:number;realized_revenue:number;approved_value:number;chart:ChartPoint[];recent_orders:Pick<Order,'id'|'status'|'created_at'|'total'|'customer_name'>[];low_stock:{id:number;title:string;stock:number}[];best_sellers:{title:string;units:number;revenue:number}[]};
export type RevenueData={realized_revenue:number;completed_orders:number;units_sold:number;average_order_value:number;pending_value:number;approved_value:number;lost_value:number;from:string;to:string;chart:ChartPoint[];top_books:{title:string;units:number;revenue:number}[];top_categories:{category:string;units:number;revenue:number}[];top_authors:{id:number;name:string;units:number;revenue:number}[];revenue_by_tier:{code:string;name:string;orders:number;customers:number;revenue:number;share:number}[]};
export type PromotionScope='order'|'book'|'category';
export type PromotionDiscountType='percentage'|'fixed';
export type PromotionStatus='scheduled'|'active'|'expired'|'disabled';
export type PromotionTarget={id:number;title?:string;name?:string;price?:number;slug?:string;isActive:boolean};
export type Promotion={id:number;name:string;code:string;description:string;discountType:PromotionDiscountType;discountValue:number;maximumDiscount:number|null;minimumOrderAmount:number;usageLimitTotal:number|null;usageLimitPerUser:number|null;usageCount:number;eligibleVipTiers:VipTierCode[]|null;minimumVipTier:{code:'SILVER'|'GOLD'|'PLATINUM';name:string;level:number}|null;scope:PromotionScope;startAt:string;endAt:string;isActive:boolean;status:PromotionStatus;createdAt:string;updatedAt:string};
export type PromotionDetail=Promotion&{books:PromotionTarget[];categories:PromotionTarget[]};
export type SavePromotionPayload={name:string;code:string;description:string;discountType:PromotionDiscountType;discountValue:number;maximumDiscount:number|null;minimumOrderAmount:number;usageLimitTotal:number|null;usageLimitPerUser:number|null;minimumVipTier:'SILVER'|'GOLD'|'PLATINUM'|null;eligibleVipTiers?:VipTierCode[];scope:PromotionScope;startAt:string;endAt:string;isActive:boolean;bookIds:number[];categoryIds:number[]};
export type PromotionListResponse=Page<Promotion>;
export type AdminReview={id:number;rating:number;comment:string|null;createdAt:string;updatedAt:string;bookId:number;bookTitle:string;userId:number;userName:string;userEmail:string;isHidden:boolean;editCount:number};
export type AdminWithdrawal={id:number;user_id:number;amount:number;status:'pending'|'completed'|'rejected';bank_account_id:number|null;bank_name_snapshot:string;bank_code_snapshot:string;account_number_snapshot:string;account_holder_name_snapshot:string;admin_note:string|null;bank_reference:string|null;requested_at:string;completed_at:string|null;rejected_at:string|null;email:string;customer_name:string};
