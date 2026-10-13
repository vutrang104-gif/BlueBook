import { request } from './api';
import type { BlukHistory, RewardsOverview } from '../types/rewards';

const timeout = () => AbortSignal.timeout(15000);
export const rewardsApi = {
  overview: () => request<RewardsOverview>('/api/rewards', { signal: timeout() }),
  checkin: () => request<RewardsOverview>('/api/rewards/check-in', { method: 'POST', signal: timeout() }),
  openBox: (campaignId: number, selectedBox: number) => request<RewardsOverview>(`/api/rewards/campaigns/${campaignId}/claim`, {
    method: 'POST', body: JSON.stringify({ selectedBox }), signal: timeout(),
  }),
  history: (before: string) => request<BlukHistory>(`/api/rewards/history?before=${encodeURIComponent(before)}`, { signal: timeout() }),
};
