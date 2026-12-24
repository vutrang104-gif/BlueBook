export interface BlukTransaction {
  id: string;
  type: string;
  amount: number;
  reason: string;
  createdAt: string;
  date: string;
}
export interface BlukHistory { items: BlukTransaction[]; nextCursor: string | null }
export interface RewardsOverview {
  balance: number;
  businessDate: string;
  timezone: string;
  serverTime: string;
  nextRefreshAt: string;
  daily: {
    todayClaimed: boolean;
    streak: number;
    rewardCycleDay: number;
    rewards: { day: number; amount: number; state: 'received' | 'current' | 'future' }[];
  };
  campaign: {
    id: number;
    code: string;
    name: string;
    type: 'OPEN_BOX';
    startDate: string;
    endDate: string;
    status: 'active' | 'upcoming' | 'ended' | 'inactive';
    bannerUrl: string;
    boxCount: number;
    maxRewardAmount?: number;
    todayClaimed: boolean;
    selectedBox: number | null;
    rewardAmount: number | null;
    claimedAt: string | null;
    claimDate: string | null;
  } | null;
  history: BlukHistory;
}
