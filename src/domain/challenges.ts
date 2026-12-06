import type { Challenge, ChallengeMetric, ChallengeTemplate, WellnessEntry, Workout } from './types';
import type { CompletedOccurrence } from './stats';
import { CATEGORY_MAP } from './catalog/activities';
import { CHALLENGE_TEMPLATES, OFFERS_PER_PERIOD } from './catalog/challenges';
import { XP_RULES, COIN_RULES } from './xp';
import { endOfMonth, endOfWeek, startOfMonth, startOfWeek, type DateKey } from '@/lib/date';
import { seededPick } from '@/lib/id';

export interface ProgressInputs {
  completed: CompletedOccurrence[];
  workouts: Workout[];
  wellness: WellnessEntry[];
}

/** Progress for a metric inside [from, to], derived from source data. */
export function metricValue(metric: ChallengeMetric, from: DateKey, to: DateKey, input: ProgressInputs): number {
  const occ = input.completed.filter((c) => c.date >= from && c.date <= to);
  const active = occ.filter((c) => c.category !== 'rest');
  const wellness = input.wellness.filter((w) => w.date >= from && w.date <= to);
  switch (metric) {
    case 'activities_completed': return active.length;
    case 'active_minutes': return active.reduce((s, c) => s + c.durationMin, 0);
    case 'active_days': return new Set(active.map((c) => c.date)).size;
    case 'stretch_sessions': return occ.filter((c) => c.category === 'stretching' || c.category === 'mobility').length;
    case 'workouts_completed': return input.workouts.filter((w) => w.status === 'completed' && w.date >= from && w.date <= to).length;
    case 'checkins': return wellness.length;
    case 'sleep_logged': return wellness.filter((w) => (w.sleepHours ?? 0) > 0).length;
    case 'hydration_logged': return wellness.filter((w) => (w.hydrationGlasses ?? 0) > 0).length;
    case 'rest_days': return new Set([...occ.filter((c) => c.category === 'rest').map((c) => c.date), ...wellness.filter((w) => w.isRestDay).map((w) => w.date)]).size;
    case 'outdoor_sessions': return active.filter((c) => CATEGORY_MAP[c.category]?.outdoor).length;
    case 'sports_sessions': return active.filter((c) => c.category === 'sports' || c.category === 'pe').length;
    case 'distinct_categories': return new Set(active.map((c) => c.category)).size;
  }
}

export function challengeProgress(c: Pick<Challenge, 'metric' | 'startDate' | 'endDate' | 'target'>, input: ProgressInputs) {
  const current = metricValue(c.metric, c.startDate, c.endDate, input);
  return { current: Math.min(current, c.target), target: c.target, pct: c.target ? Math.min(1, current / c.target) : 0, done: current >= c.target };
}

export function periodWindow(period: 'daily' | 'weekly' | 'monthly', today: DateKey, weekStartsOn: 0 | 1 = 1) {
  if (period === 'daily') return { start: today, end: today, key: `D${today}` };
  if (period === 'weekly') { const s = startOfWeek(today, weekStartsOn); return { start: s, end: endOfWeek(today, weekStartsOn), key: `W${s}` }; }
  return { start: startOfMonth(today), end: endOfMonth(today), key: `M${today.slice(0, 7)}` };
}

export interface ChallengeOffer {
  template: ChallengeTemplate;
  start: DateKey;
  end: DateKey;
  periodKey: string;
  rewardXp: number;
  rewardCoins: number;
}

/** Deterministic offers for the current day, week and month. Nothing is stored until a user joins. */
export function currentOffers(today: DateKey, weekStartsOn: 0 | 1 = 1): ChallengeOffer[] {
  const out: ChallengeOffer[] = [];
  for (const period of ['daily', 'weekly', 'monthly'] as const) {
    const w = periodWindow(period, today, weekStartsOn);
    const pool = CHALLENGE_TEMPLATES.filter((t) => t.period === period);
    for (const t of seededPick(pool, OFFERS_PER_PERIOD[period], w.key)) {
      out.push({ template: t, start: w.start, end: w.end, periodKey: w.key, rewardXp: XP_RULES.challenge[period], rewardCoins: COIN_RULES.challenge[period] });
    }
  }
  return out;
}
