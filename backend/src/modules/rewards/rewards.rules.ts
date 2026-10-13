import { randomInt } from 'node:crypto';

export const REWARDS_TIMEZONE = 'Asia/Ho_Chi_Minh';
export const DAILY_REWARDS = [200, 200, 200, 300, 300, 500, 1000] as const;
const calendar = new Intl.DateTimeFormat('en-CA', { timeZone: REWARDS_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
export function businessDate(now: Date): string {
  const parts = calendar.formatToParts(now);
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)!.value).join('-');
}
export function previousDate(today: string): string {
  return new Date(Date.parse(`${today}T12:00:00Z`) - 86400000).toISOString().slice(0, 10);
}
export function checkinState(today: string, last?: { attendance_date: string; streak_after_claim: number; reward_cycle_day: number }) {
  const todayClaimed = last?.attendance_date === today;
  const streak = last && (todayClaimed || last.attendance_date === previousDate(today)) ? last.streak_after_claim : 0;
  const rewardCycleDay = todayClaimed ? last!.reward_cycle_day : (streak % 7) + 1;
  return { todayClaimed, streak, rewardCycleDay, rewards: DAILY_REWARDS.map((amount, index) => ({
    day: index + 1, amount,
    state: index + 1 < rewardCycleDay || (index + 1 === rewardCycleDay && todayClaimed) ? 'received' : index + 1 === rewardCycleDay ? 'current' : 'future',
  })) };
}
export interface RewardBucket { min: number; max: number; weight: number }
export interface CampaignConfig { dailyAttempt: number; boxCount: number; bannerUrl: string; withinBucket: string; buckets: RewardBucket[] }
export function drawReward(config: CampaignConfig, random: (max: number) => number = randomInt): number {
  const buckets = config.buckets;
  if (config.dailyAttempt !== 1 || config.boxCount !== 6 || config.withinBucket !== 'uniform' || !Array.isArray(buckets)
    || buckets.reduce((sum, b) => sum + b.weight, 0) !== 10000
    || buckets.some(b => !Number.isInteger(b.weight) || b.weight <= 0 || !Number.isInteger(b.min) || !Number.isInteger(b.max)
      || b.min < 1000 || b.max > 50000 || b.min > b.max || b.min % 1000 !== 0 || b.max % 1000 !== 0)) {
    throw new Error('Invalid Bluk campaign probability configuration');
  }
  let ticket = random(10000);
  for (const bucket of buckets) {
    if (ticket < bucket.weight) return bucket.min + random((bucket.max - bucket.min) / 1000 + 1) * 1000;
    ticket -= bucket.weight;
  }
  throw new Error('Invalid random ticket');
}
