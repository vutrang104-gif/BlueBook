import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { validate } from 'class-validator';
import { businessDate, checkinState, DAILY_REWARDS, drawReward, type CampaignConfig } from './rewards.rules';
import { OpenBoxDto, RewardsHistoryDto } from './rewards.controller';

const config: CampaignConfig = { dailyAttempt: 1, boxCount: 6, withinBucket: 'uniform', bannerUrl: '', buckets: [
  { min: 1000, max: 5000, weight: 7000 }, { min: 6000, max: 10000, weight: 2000 },
  { min: 11000, max: 20000, weight: 800 }, { min: 21000, max: 30000, weight: 150 },
  { min: 40000, max: 40000, weight: 40 }, { min: 50000, max: 50000, weight: 10 },
] };

test('fixed daily rewards sum to 2700; continuous streak and cycle are separate', () => {
  assert.deepEqual(DAILY_REWARDS, [200, 200, 200, 300, 300, 500, 1000]);
  assert.equal(DAILY_REWARDS.reduce((sum, value) => sum + value, 0), 2700);
  assert.deepEqual(checkinState('2026-10-11').rewards.map(day => day.state), ['current', 'future', 'future', 'future', 'future', 'future', 'future']);
  const day7 = { attendance_date: '2026-10-10', streak_after_claim: 7, reward_cycle_day: 7 };
  assert.equal(checkinState('2026-10-10', day7).rewards.filter(day => day.state === 'received').length, 7);
  const next = checkinState('2026-10-11', day7);
  assert.equal(next.streak, 7); assert.equal(next.rewardCycleDay, 1); assert.equal(next.todayClaimed, false);
  const missed = checkinState('2026-10-12', day7);
  assert.equal(missed.streak, 0); assert.equal(missed.rewardCycleDay, 1);
  const long = checkinState('2026-10-11', { attendance_date: '2026-10-11', streak_after_claim: 102, reward_cycle_day: 4 });
  assert.equal(long.streak, 102); assert.equal(long.rewardCycleDay, 4);
});

test('Vietnamese calendar rolls over at 17:00 UTC, including year and leap day', () => {
  assert.equal(businessDate(new Date('2026-10-10T16:59:00Z')), '2026-10-10');
  assert.equal(businessDate(new Date('2026-10-10T17:01:00Z')), '2026-10-11');
  assert.equal(businessDate(new Date('2026-12-31T17:00:00Z')), '2027-01-01');
  assert.equal(checkinState('2028-03-01', { attendance_date: '2028-02-29', streak_after_claim: 2, reward_cycle_day: 2 }).streak, 2);
});

test('all 10000 lottery tickets match exact bucket probabilities; every step is reachable', () => {
  const counts = new Map<number, number>();
  for (let ticket = 0; ticket < 10000; ticket++) {
    let calls = 0;
    const result = drawReward(config, () => calls++ === 0 ? ticket : 0);
    counts.set(result, (counts.get(result) || 0) + 1);
  }
  assert.deepEqual([...counts.entries()], [[1000, 7000], [6000, 2000], [11000, 800], [21000, 150], [40000, 40], [50000, 10]]);
  let ticket = 0;
  for (const bucket of config.buckets) {
    for (let value = bucket.min; value <= bucket.max; value += 1000) {
      let calls = 0;
      assert.equal(drawReward(config, max => {
        if (calls++ === 0) { assert.equal(max, 10000); return ticket; }
        assert.equal(max, (bucket.max - bucket.min) / 1000 + 1);
        return (value - bucket.min) / 1000;
      }), value);
    }
    ticket += bucket.weight;
  }
  assert.throws(() => drawReward({ ...config, withinBucket: 'unconfigured' }));
});

test('DTO validation rejects out-of-range boxes, fractional values and unsafe cursors', async () => {
  for (const selectedBox of [0, 7, 1.5, '1', null]) assert((await validate(Object.assign(new OpenBoxDto(), { selectedBox }))).length);
  assert.equal((await validate(Object.assign(new OpenBoxDto(), { selectedBox: 6 }))).length, 0);
  for (const before of ['-1', '1;DROP TABLE users', '999999999999999999999']) assert((await validate(Object.assign(new RewardsHistoryDto(), { before }))).length);
});
