import { BadRequestException } from '@nestjs/common';

export interface CreativeDefinition {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly campaignType: string;
  readonly placement: string;
  readonly compatibilityMode: 'GENERIC' | 'BOOK_SPECIFIC';
  readonly enabled: boolean;
}

// Code-owned definitions. No database IDs, title matching or component names.
export const CAMPAIGN_CREATIVES: readonly CreativeDefinition[] = Object.freeze([
  Object.freeze({key:'ALICE_CINEMATIC',label:'Alice Cinematic',
    description:'Creative chuyên biệt cho ấn bản Alice tương ứng.',
    campaignType:'PRODUCT_LAUNCH',placement:'HOME_CINEMATIC',compatibilityMode:'BOOK_SPECIFIC' as const,enabled:true}),
]);

export const BOOK_IDENTITY_PENDING = 'Source hiện không có stable Book identity phù hợp để enforce BOOK_SPECIFIC compatibility.';

export function resolveCreative(key: string | null | undefined) {
  return CAMPAIGN_CREATIVES.find(creative=>creative.key===key && creative.enabled);
}

export function validateCreative(input:{creativeKey:string;type:string;placement:string}) {
  const creative=resolveCreative(input.creativeKey);
  if(!creative) throw new BadRequestException('Creative không tồn tại hoặc không còn được hỗ trợ');
  if(creative.campaignType!==input.type) throw new BadRequestException('Creative không hỗ trợ loại chiến dịch đã chọn');
  if(creative.placement!==input.placement) throw new BadRequestException('Creative không hỗ trợ vị trí hiển thị đã chọn');
  // BOOK_SPECIFIC auto-validation is deliberately NOT IMPLEMENTED pending an approved edition identity.
  return creative;
}

export function creativeCatalog(filters:{type?:string;placement?:string}={}) {
  return CAMPAIGN_CREATIVES.filter(creative=>creative.enabled &&
    (!filters.type||creative.campaignType===filters.type) && (!filters.placement||creative.placement===filters.placement))
    .map(creative=>({...creative,
      compatible:creative.compatibilityMode==='GENERIC'?true:null,
      compatibilityStatus:creative.compatibilityMode==='GENERIC'?'COMPATIBLE':'NOT_IMPLEMENTED',
      incompatibilityReason:null,
      compatibilityNote:creative.compatibilityMode==='BOOK_SPECIFIC'?BOOK_IDENTITY_PENDING:null}));
}
