import { ApiError } from '../services/ApiError';
import type { Campaign, CampaignBook, CampaignEffectiveStatus, CampaignPlacement, CampaignType, CreateCampaignPayload, UpdateCampaignPayload } from './types';

export const campaignStatusLabels:Record<CampaignEffectiveStatus,string>={DRAFT:'Bản nháp',SCHEDULED:'Sắp diễn ra',ACTIVE:'Đang diễn ra',ENDED:'Đã kết thúc',CANCELLED:'Đã hủy',ARCHIVED:'Đã lưu trữ'};
export const campaignTypeLabels:Record<CampaignType,string>={PRODUCT_LAUNCH:'Ra mắt sản phẩm',MINIGAME:'Mini game'};
export const campaignPlacementLabels:Record<CampaignPlacement,string>={HOME_CINEMATIC:'Home Cinematic',REWARDS_MINIGAME:'Rewards Mini game'};
export const campaignBadgeTone:Record<CampaignEffectiveStatus,string>={DRAFT:'promotion-expired',SCHEDULED:'promotion-scheduled',ACTIVE:'promotion-active',ENDED:'promotion-expired',CANCELLED:'cancelled',ARCHIVED:'promotion-expired'};

export function campaignDate(value:string|null|undefined):string {
  if(!value||!Number.isFinite(Date.parse(value))) return 'Chưa có lịch';
  const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value));
  const parts=Object.fromEntries(p.map(part=>[part.type,part.value]));
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
}
export function campaignLocalInput(value:string|Date):string {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value));
  const p=Object.fromEntries(parts.map(part=>[part.type,part.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export function campaignInstant(value:string):string {
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error('Vui lòng nhập ngày và giờ hợp lệ.');
  const instant=new Date(`${value}:00+07:00`);
  if(!Number.isFinite(instant.getTime())||campaignLocalInput(instant)!==value) throw new Error('Vui lòng nhập ngày và giờ hợp lệ.');
  return instant.toISOString();
}
export function campaignActions(campaign:Campaign):('edit'|'publish'|'end'|'cancel'|'archive')[] {
  if(campaign.type!=='PRODUCT_LAUNCH') return [];
  switch(campaign.effectiveStatus) {
    case 'DRAFT':return ['edit','publish'];
    case 'SCHEDULED':return ['edit','cancel'];
    case 'ACTIVE':return ['edit','end','cancel'];
    case 'ENDED':case 'CANCELLED':return ['archive'];
    default:return [];
  }
}
export function canEnableReminder(book:CampaignBook|null):boolean {
  return Boolean(book&&book.is_active!==false&&book.category_is_active!==false&&book.release_status==='scheduled'&&book.is_upcoming===true);
}
export function bookReleaseLabel(book:CampaignBook):string {
  if(book.release_status==='cancelled') return 'Đã hủy mở bán';
  if(book.is_upcoming) return `Sắp mở bán: ${campaignDate(book.release_at)}`;
  if(book.release_status==='on_sale'||book.is_purchasable) return 'Cuốn sách này hiện đã mở bán.';
  return 'Đã đến lịch mở bán; khả năng mua phụ thuộc trạng thái và tồn kho.';
}
export function campaignError(cause:unknown):string {
  const message=cause instanceof Error?cause.message:'Không thể hoàn tất thao tác. Vui lòng thử lại.';
  if(cause instanceof ApiError&&cause.status===409&&/trùng placement|overlap/i.test(message))
    return 'Khoảng thời gian này đã có một chiến dịch sử dụng Home Cinematic. Hãy thay đổi thời gian hoặc kết thúc chiến dịch hiện tại.';
  return message;
}

export interface CampaignDraft {name:string;code:string;startAt:string;endAt:string;book:CampaignBook|null;placement:'HOME_CINEMATIC';creativeKey:string;reminderEnabled:boolean;}
export function initialCampaignDraft(campaign?:Campaign):CampaignDraft {
  return {name:campaign?.name??'',code:campaign?.code??'',startAt:campaignLocalInput(campaign?.startAt??new Date()),
    endAt:campaignLocalInput(campaign?.endAt??new Date(Date.now()+7*86400000)),book:campaign?.book??null,
    placement:'HOME_CINEMATIC',creativeKey:campaign?.creativeKey??'',reminderEnabled:campaign?.reminderEnabled??false};
}
export function campaignDraftError(draft:CampaignDraft,campaign?:Campaign):string {
  if(!draft.name.trim()) return 'Vui lòng nhập tên chiến dịch.';
  if(!draft.code.trim()) return 'Vui lòng nhập mã chiến dịch.';
  if(!/^[A-Za-z0-9_-]+$/.test(draft.code.trim())) return 'Mã chỉ gồm chữ, số, dấu gạch ngang hoặc gạch dưới.';
  if(!draft.book) return 'Vui lòng chọn sách.';
  if(!draft.startAt||!draft.endAt) return 'Vui lòng nhập thời gian bắt đầu và kết thúc.';
  let start:string,end:string;
  try {start=campaignInstant(draft.startAt);end=campaignInstant(draft.endAt);}catch(cause){return campaignError(cause);}
  if(Date.parse(end)<=Date.parse(start)) return 'Thời gian kết thúc phải sau thời gian bắt đầu.';
  if(campaign?.effectiveStatus==='ACTIVE'&&Date.parse(end)<=Date.now()) return 'Thời gian kết thúc phải ở tương lai.';
  if(!draft.placement||!draft.creativeKey) return 'Vui lòng chọn vị trí hiển thị và creative.';
  const changingReminder=!campaign||draft.book.id!==campaign.bookId||draft.reminderEnabled!==campaign.reminderEnabled;
  if(changingReminder&&draft.reminderEnabled&&!canEnableReminder(draft.book)&&campaign?.effectiveStatus!=='ACTIVE')
    return 'Sách chưa có lịch mở bán phù hợp. Hãy tắt nhắc mở bán hoặc chỉnh lịch tại Quản lý sách.';
  return '';
}
export function campaignPayload(draft:CampaignDraft,campaign?:Campaign):CreateCampaignPayload|UpdateCampaignPayload {
  if(campaign?.effectiveStatus==='ACTIVE') return {name:draft.name.trim(),...(draft.endAt!==campaignLocalInput(campaign.endAt)?{endAt:campaignInstant(draft.endAt)}:{})};
  const base={name:draft.name.trim(),startAt:campaignInstant(draft.startAt),endAt:campaignInstant(draft.endAt),
    bookId:draft.book!.id,creativeKey:draft.creativeKey,reminderEnabled:draft.reminderEnabled};
  // Never overwrite displayConfig: no renderer-specific display fields exist yet.
  if(campaign?.effectiveStatus==='SCHEDULED') {
    return {name:base.name,
      ...(draft.startAt!==campaignLocalInput(campaign.startAt)?{startAt:base.startAt}:{}),
      ...(draft.endAt!==campaignLocalInput(campaign.endAt)?{endAt:base.endAt}:{}),
      ...(base.bookId!==campaign.bookId?{bookId:base.bookId}:{}),
      ...(base.creativeKey!==campaign.creativeKey?{creativeKey:base.creativeKey}:{}),
      ...(base.reminderEnabled!==campaign.reminderEnabled?{reminderEnabled:base.reminderEnabled}:{}),
    };
  }
  return {...base,code:draft.code.trim().toUpperCase(),type:'PRODUCT_LAUNCH',placement:draft.placement};
}
