export type CampaignPlacement = 'HOME_CINEMATIC' | 'REWARDS_MINIGAME';
export type CampaignType = 'PRODUCT_LAUNCH' | 'MINIGAME';
export interface CampaignBookSummary {
  id: number;
  title: string;
  stock: number;
  release_status: 'scheduled' | 'on_sale' | 'cancelled';
  release_at: string | null;
  is_upcoming: boolean;
  is_purchasable: boolean;
  is_active: boolean;
  category_is_active: boolean;
}
export interface PublicCampaign {
  id: number;
  code: string;
  name: string;
  type: CampaignType;
  placement: CampaignPlacement;
  managementStatus: 'PUBLISHED';
  effectiveStatus: 'ACTIVE';
  startAt: string;
  endAt: string;
  creativeKey: string;
  reminderEnabled: boolean;
  displayConfig: Record<string, unknown>;
  book: CampaignBookSummary;
}
