import type { ActivityCategory, ChallengePeriod, LedgerKind } from './types';

/** Participation XP (logging activity, check-ins, recovery) is capped per day. */
export const DAILY_XP_CAP = 150;
export const DAILY_COIN_CAP = 30;
export const CAPPED_KINDS: LedgerKind[] = ['activity', 'checkin', 'recovery', 'new_activity'];

export const XP_RULES = {
  activity: 30,
  stretching: 20,
  recovery: 30,
  checkin: 10,
  newActivity: 50,
  milestone: 75,
  challenge: { daily: 40, weekly: 100, monthly: 200, custom: 60 } as Record<ChallengePeriod, number>,
};

export const COIN_RULES = {
  activity: 5,
  checkin: 2,
  recovery: 5,
  newActivity: 10,
  milestone: 25,
  challenge: { daily: 10, weekly: 30, monthly: 60, custom: 15 } as Record<ChallengePeriod, number>,
  welcome: 50,
};

export function activityXp(category: ActivityCategory): { xp: number; coins: number; label: string } {
  if (category === 'rest') return { xp: XP_RULES.recovery, coins: COIN_RULES.recovery, label: 'Recovery day recorded' };
  if (category === 'stretching' || category === 'mobility') return { xp: XP_RULES.stretching, coins: COIN_RULES.activity, label: 'Stretch & mobility session' };
  return { xp: XP_RULES.activity, coins: COIN_RULES.activity, label: 'Activity completed' };
}

/**
 * Applies the daily cap. Returns how much of the requested amount can still be
 * granted today. Never negative: earned XP is never taken back.
 */
export function applyCap(requested: number, usedToday: number, cap: number): number {
  if (requested <= 0) return 0;
  return Math.max(0, Math.min(requested, cap - usedToday));
}

// ---------------------------------------------------------------- levels
/** Total XP required to *reach* a level. L1 = 0, L2 = 100, L3 = 300, L4 = 600 … */
export function xpForLevel(level: number): number {
  const l = Math.max(1, Math.floor(level));
  return 50 * (l - 1) * l;
}

export function levelFromXp(totalXp: number): number {
  const xp = Math.max(0, totalXp);
  // Solve 50 l (l - 1) <= xp for the largest integer l.
  let l = Math.floor((1 + Math.sqrt(1 + (8 * xp) / 100)) / 2);
  while (xpForLevel(l + 1) <= xp) l++;
  while (l > 1 && xpForLevel(l) > xp) l--;
  return Math.max(1, l);
}

export function levelProgress(totalXp: number) {
  const level = levelFromXp(totalXp);
  const floor = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, floor, next, into: totalXp - floor, span: next - floor, pct: (totalXp - floor) / (next - floor) };
}

export const LEVEL_TITLES: { level: number; id: string; name: string }[] = [
  { level: 1, id: 'title-fresh-starter', name: 'Fresh Starter' },
  { level: 3, id: 'title-warm-up-hero', name: 'Warm-up Hero' },
  { level: 5, id: 'title-habit-builder', name: 'Habit Builder' },
  { level: 8, id: 'title-steady-mover', name: 'Steady Mover' },
  { level: 12, id: 'title-rhythm-keeper', name: 'Rhythm Keeper' },
  { level: 16, id: 'title-balance-master', name: 'Balance Master' },
  { level: 20, id: 'title-foundy-legend', name: 'Foundy Legend' },
  { level: 30, id: 'title-mythic-mover', name: 'Mythic Mover' },
];

export function unlockedLevelTitles(level: number) {
  return LEVEL_TITLES.filter((t) => level >= t.level);
}

// ---------------------------------------------------------------- seasons
/** Monthly seasons. Tiers reward steady participation, never extremes. */
export const SEASON_TIERS = [
  { id: 'bronze', name: 'Bronze', xp: 300, coins: 30 },
  { id: 'silver', name: 'Silver', xp: 800, coins: 60 },
  { id: 'gold', name: 'Gold', xp: 1500, coins: 100 },
  { id: 'platinum', name: 'Platinum', xp: 2400, coins: 150 },
];

export const SEASON_NAMES = [
  'New Year Kickoff', 'Frost & Flow', 'Spring Into It', 'Blossom Season', 'Sunny Strides', 'Midsummer Moves',
  'Heatwave Hustle', 'Late Summer League', 'Back to Rhythm', 'Harvest Hustle', 'Cosy Cardio', 'Festive Fitness',
];

export function seasonName(monthKey: string): string {
  const m = Number(monthKey.slice(5, 7));
  return SEASON_NAMES[(m - 1 + 12) % 12] ?? 'Season';
}
