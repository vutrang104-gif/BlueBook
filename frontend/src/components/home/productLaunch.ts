import type { PublicCampaign } from '../../types/campaign';

// Validate the public contract, without deriving campaign or Book lifecycle from client time.
export function alicePlacement(value: unknown): PublicCampaign | null {
  if (!value || typeof value !== 'object') return null;
  const campaign = value as Partial<PublicCampaign>;
  const book = campaign.book;
  if (campaign.type !== 'PRODUCT_LAUNCH' || campaign.placement !== 'HOME_CINEMATIC' ||
      campaign.creativeKey !== 'ALICE_CINEMATIC' || campaign.effectiveStatus !== 'ACTIVE' ||
      campaign.managementStatus !== 'PUBLISHED' || !Number.isInteger(campaign.id) || Number(campaign.id) < 1 ||
      typeof campaign.reminderEnabled !== 'boolean' ||
      typeof campaign.startAt !== 'string' || !Number.isFinite(Date.parse(campaign.startAt)) ||
      typeof campaign.endAt !== 'string' || !Number.isFinite(Date.parse(campaign.endAt)) ||
      !book || !Number.isInteger(book.id) || book.id < 1 || typeof book.title !== 'string' || !book.title.trim() ||
      !Number.isInteger(book.stock) || book.stock < 0 || book.is_active !== true || book.category_is_active !== true ||
      !['scheduled', 'on_sale'].includes(book.release_status) ||
      typeof book.is_upcoming !== 'boolean' || typeof book.is_purchasable !== 'boolean' ||
      book.release_status === 'scheduled' && book.release_at === null ||
      !(book.release_at === null || typeof book.release_at === 'string' && Number.isFinite(Date.parse(book.release_at)))) return null;
  return campaign as PublicCampaign;
}

export function campaignCta(campaign: PublicCampaign): 'reminder' | 'purchase' | 'detail' {
  if (campaign.book.is_upcoming) return campaign.reminderEnabled ? 'reminder' : 'detail';
  return campaign.book.is_purchasable && campaign.book.stock > 0 ? 'purchase' : 'detail';
}
