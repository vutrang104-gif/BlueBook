import { request } from './api';
import type { CampaignPlacement, PublicCampaign } from '../types/campaign';

export const fetchCampaignPlacement = (placement: CampaignPlacement, signal?: AbortSignal) =>
  request<PublicCampaign | null>(`/api/campaigns/placements/${placement}`, { signal });
