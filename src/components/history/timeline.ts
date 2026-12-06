// Builds the unified activity timeline from source records. Nothing here is
// stored: the timeline is derived, so edits and deletes are always reflected.
// In FoundyFit 2.0 this same event shape becomes the family feed.
import type { AchievementUnlock, Activity, Challenge, Exercise, LedgerEntry, Purchase, WellnessEntry, Workout } from '@/domain/types';
import { t } from '@/i18n';
import { completedOccurrences } from '@/domain/stats';
import { categoryMeta } from '@/domain/catalog/activities';
import { ACHIEVEMENT_MAP, RARITY_META } from '@/domain/catalog/achievements';
import { LEVEL_TITLES, levelFromXp } from '@/domain/xp';
import { formatDuration, parseDateKey, timeToMinutes, toDateKey, type DateKey } from '@/lib/date';

export type EventKind = 'activity' | 'workout' | 'checkin' | 'achievement' | 'level' | 'purchase' | 'challenge';

export const KIND_META: Record<EventKind, { label: string; one: string; icon: string; color: string }> = {
  activity: { label: 'Activities', one: 'Activity', icon: 'Activity', color: '#F97316' },
  workout: { label: 'Workouts', one: 'Workout', icon: 'Dumbbell', color: '#EA580C' },
  checkin: { label: 'Check-ins', one: 'Check-in', icon: 'HeartPulse', color: '#EC4899' },
  achievement: { label: 'Achievements', one: 'Achievement', icon: 'Award', color: '#6366F1' },
  level: { label: 'Level ups', one: 'Level up', icon: 'TrendingUp', color: '#8B5CF6' },
  purchase: { label: 'Rewards & shop', one: 'Reward', icon: 'ShoppingBag', color: '#EAB308' },
  challenge: { label: 'Challenges', one: 'Challenge', icon: 'Flag', color: '#22C55E' },
};

export type TimelineAction =
  | { type: 'editActivity'; activity: Activity; date: DateKey }
  | { type: 'link'; to: string; label: string };

export interface TimelineEvent {
  id: string;
  kind: EventKind;
  at: number; // epoch ms used for ordering
  date: DateKey;
  title: string;
  detail: string;
  icon: string;
  color: string;
  badge?: string;
  action?: TimelineAction;
}

export interface TimelineSources {
  activities: Activity[];
  workouts: Workout[];
  wellness: WellnessEntry[];
  unlocks: AchievementUnlock[];
  ledger: LedgerEntry[];
  purchases: Purchase[];
  challenges: Challenge[];
  exercises: Exercise[];
}

const atOnDate = (date: DateKey, minutes: number) => parseDateKey(date).getTime() + minutes * 60_000;
const dayOf = (ms: number) => toDateKey(new Date(ms));

export function buildTimeline(src: TimelineSources): TimelineEvent[] {
  const out: TimelineEvent[] = [];
  const workoutIds = new Set(src.workouts.filter((w) => w.status === 'completed').map((w) => w.id));
  const byId = new Map(src.activities.map((a) => [a.id, a]));
  const exName = new Map(src.exercises.map((e) => [e.id, e.name]));

  // Completed calendar occurrences (those created by a logged workout are shown as the workout itself).
  for (const c of completedOccurrences(src.activities)) {
    const a = byId.get(c.activityId);
    if (!a) continue;
    if (a.workoutId && workoutIds.has(a.workoutId)) continue;
    const meta = categoryMeta(c.category);
    const parts = [t(meta.label)];
    if (c.durationMin) parts.push(formatDuration(c.durationMin));
    if (c.distanceKm) parts.push(`${Math.round(c.distanceKm * 100) / 100} km`);
    if (a.notes?.trim()) parts.push(`“${a.notes.trim()}”`);
    out.push({
      id: `act:${c.activityId}:${c.date}`, kind: 'activity', date: c.date, at: atOnDate(c.date, timeToMinutes(c.startTime) ?? 12 * 60),
      title: c.category === 'rest' ? t('Rest day: {name}', { name: c.name }) : c.name, detail: parts.join(' · '), icon: meta.icon, color: a.color ?? meta.color,
      action: { type: 'editActivity', activity: a, date: c.date },
    });
  }

  // Logged workouts.
  for (const w of src.workouts) {
    if (w.status !== 'completed') continue;
    const used = w.exercises.filter((e) => e.sets.some((s) => s.completed));
    const sets = used.reduce((s, e) => s + e.sets.filter((x) => x.completed).length, 0);
    const minutes = w.endedAt ? Math.max(1, Math.round((w.endedAt - w.startedAt) / 60000)) : 0;
    const names = used.slice(0, 3).map((e) => t(exName.get(e.exerciseId) ?? 'Exercise'));
    const more = used.length > 3 ? ` ${t('+{n} more', { n: used.length - 3 })}` : '';
    out.push({
      id: `wo:${w.id}`, kind: 'workout', date: w.date, at: w.endedAt ?? w.startedAt,
      title: w.name, detail: [used.length === 1 ? t('1 exercise') : t('{n} exercises', { n: used.length }), sets === 1 ? t('1 set') : t('{n} sets', { n: sets }), minutes ? formatDuration(minutes) : '', names.length ? names.join(', ') + more : ''].filter(Boolean).join(' · '),
      icon: 'Dumbbell', color: KIND_META.workout.color, action: { type: 'link', to: '/workouts', label: 'Open workouts' },
    });
  }

  // Wellness check-ins.
  for (const w of src.wellness) {
    const parts: string[] = [];
    if (w.isRestDay) parts.push(t('Rest day'));
    if (w.sleepHours !== undefined) parts.push(t('{n} h sleep', { n: w.sleepHours }));
    if (w.mood !== undefined) parts.push(t('mood {n}/5', { n: w.mood }));
    if (w.energy !== undefined) parts.push(t('energy {n}/5', { n: w.energy }));
    if (w.hydrationGlasses !== undefined) parts.push(t('{n} glasses of water', { n: w.hydrationGlasses }));
    if (w.notes?.trim()) parts.push(`“${w.notes.trim()}”`);
    const sameDay = dayOf(w.createdAt) === w.date;
    out.push({
      id: `well:${w.id}`, kind: 'checkin', date: w.date, at: sameDay ? w.createdAt : atOnDate(w.date, 20 * 60),
      title: t('Wellness check-in'), detail: parts.join(' · ') || t('Checked in'), icon: 'HeartPulse', color: KIND_META.checkin.color,
      action: { type: 'link', to: `/wellness?date=${w.date}`, label: 'Edit check-in' },
    });
  }

  // Achievements.
  for (const u of src.unlocks) {
    const def = ACHIEVEMENT_MAP[u.id];
    if (!def) continue;
    const rarity = RARITY_META[def.rarity];
    out.push({
      id: `ach:${u.id}`, kind: 'achievement', date: dayOf(u.unlockedAt), at: u.unlockedAt,
      title: t('Achievement unlocked: {name}', { name: t(def.name) }), detail: t(def.description), icon: def.icon, color: rarity.color, badge: t(rarity.label),
      action: { type: 'link', to: '/achievements', label: 'View achievements' },
    });
  }

  // Level increases, derived from the ledger's running total.
  let total = 0;
  let level = 1;
  for (const e of [...src.ledger].sort((a, b) => a.createdAt - b.createdAt)) {
    total += e.xp;
    const next = levelFromXp(total);
    for (let l = level + 1; l <= next; l++) {
      const title = LEVEL_TITLES.find((t) => t.level === l);
      out.push({
        id: `lvl:${l}`, kind: 'level', date: e.dateKey, at: e.createdAt + 1,
        title: t('Reached level {n}', { n: l }), detail: title ? t('New title unlocked: {title}', { title: t(title.name) }) : t('{n} XP earned so far', { n: total.toLocaleString() }),
        icon: 'TrendingUp', color: KIND_META.level.color,
      });
    }
    level = Math.max(level, next);
  }

  // Purchases and redeemed personal rewards.
  for (const p of src.purchases) {
    const personal = p.itemId.startsWith('reward:');
    out.push({
      id: `buy:${p.id}`, kind: 'purchase', date: dayOf(p.createdAt), at: p.createdAt,
      title: personal ? t('Redeemed: {name}', { name: p.label }) : t('Unlocked {name}', { name: t(p.label) }), detail: t('{n} FoundyCoins', { n: p.price.toLocaleString() }),
      icon: personal ? 'Gift' : 'ShoppingBag', color: KIND_META.purchase.color,
      action: { type: 'link', to: personal ? '/rewards' : '/mascot', label: personal ? 'Open rewards' : 'Open mascot' },
    });
  }

  // Completed challenges.
  for (const c of src.challenges) {
    if (c.status !== 'completed' || !c.completedAt) continue;
    out.push({
      id: `ch:${c.id}`, kind: 'challenge', date: dayOf(c.completedAt), at: c.completedAt,
      title: t('Challenge complete: {title}', { title: t(c.title) }), detail: `${t(c.description)} · ${t('+{xp} XP, +{coins} coins', { xp: c.rewardXp, coins: c.rewardCoins })}`,
      icon: c.icon || 'Flag', color: KIND_META.challenge.color, badge: t(c.period === 'custom' ? 'Custom' : c.period[0].toUpperCase() + c.period.slice(1)),
      action: { type: 'link', to: '/challenges', label: 'View challenges' },
    });
  }

  return out.sort((a, b) => b.at - a.at);
}
