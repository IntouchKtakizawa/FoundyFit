// Derived statistics. Achievements, challenges and reports all read from these
// pure functions over the source records, so editing or deleting an entry can
// never double-count progress.
import type {
  Activity, ActivityCategory, AchievementUnlock, Challenge, CustomExercise, InventoryItem, LedgerEntry,
  Mascot, Milestone, UserSettings, WellnessEntry, Workout, WorkoutTemplate,
} from './types';
import { ACTIVE_CATEGORIES, categoryMeta } from './catalog/activities';
import { levelFromXp } from './xp';
import { addDays, diffDays, monthKey, startOfWeek, timeToMinutes, weekday, type DateKey } from '@/lib/date';

export interface DataSnapshot {
  activities: Activity[];
  workouts: Workout[];
  templates: WorkoutTemplate[];
  customExercises: CustomExercise[];
  wellness: WellnessEntry[];
  challenges: Challenge[];
  milestones: Milestone[];
  ledger: LedgerEntry[];
  unlocks: AchievementUnlock[];
  inventory: InventoryItem[];
  mascot?: Mascot;
  settings?: UserSettings;
}

export interface CompletedOccurrence {
  activityId: string;
  date: DateKey;
  category: ActivityCategory;
  name: string;
  durationMin: number;
  distanceKm: number;
  startTime?: string;
  hasNotes: boolean;
  fromWorkout: boolean;
}

export function completedOccurrences(activities: Activity[]): CompletedOccurrence[] {
  const out: CompletedOccurrence[] = [];
  for (const a of activities) {
    const skipped = new Set(a.skippedOn ?? []);
    for (const date of new Set(a.completedOn ?? [])) {
      if (skipped.has(date)) continue;
      out.push({
        activityId: a.id, date, category: a.category, name: a.name,
        durationMin: Math.max(0, a.durationMin || 0), distanceKm: Math.max(0, a.distanceKm || 0),
        startTime: a.startTime, hasNotes: !!a.notes?.trim(), fromWorkout: !!a.workoutId,
      });
    }
  }
  return out.sort((x, y) => x.date.localeCompare(y.date));
}

export function filterRange<T extends { date: DateKey }>(items: T[], from: DateKey, to: DateKey): T[] {
  return items.filter((i) => i.date >= from && i.date <= to);
}

const isActive = (c: ActivityCategory) => c !== 'rest';

/** Longest and current run of consecutive keys, where `prev` steps one period back. */
function runs(keys: Set<string>, prev: (k: string) => string, current: string) {
  const len = new Map<string, number>();
  let longest = 0;
  for (const k of [...keys].sort()) {
    const l = (len.get(prev(k)) ?? 0) + 1;
    len.set(k, l);
    longest = Math.max(longest, l);
  }
  // The current run may end today/this week, or the period before (still alive).
  const now = len.get(current) ?? len.get(prev(current)) ?? 0;
  return { longest, current: now };
}

export interface Stats {
  completed: CompletedOccurrence[];
  activeCompleted: CompletedOccurrence[];
  totalCompleted: number;
  byCategory: Record<ActivityCategory, number>;
  distinctCategories: number;
  activeMinutes: number;
  distanceKm: number;
  activeDays: Set<DateKey>;
  activeWeeks: Set<string>;
  activeMonths: Set<string>;
  weekStreak: { longest: number; current: number };
  dayStreak: { longest: number; current: number };
  workoutsCompleted: number;
  setsCompleted: number;
  distinctExercises: number;
  distinctGymExercises: number;
  templates: number;
  customExercises: number;
  plannedAhead: number;
  recurringPlans: number;
  checkins: number;
  checkinStreak: { longest: number; current: number };
  sleepStreak: { longest: number; current: number };
  sleepLogs: number;
  hydrationDays: number;
  restDays: Set<DateKey>;
  earlyBird: number;
  nightOwl: number;
  weekendDays: number;
  notesWritten: number;
  balancedWeeks: number;
  challengesCompleted: number;
  milestonesCompleted: number;
  totalXp: number;
  totalCoinsEarned: number;
  level: number;
  itemsOwned: number;
  itemsEquipped: number;
  exported: boolean;
  unlockedCount: number;
}

export function buildStats(data: DataSnapshot, today: DateKey, weekStartsOn: 0 | 1 = 1): Stats {
  const completed = completedOccurrences(data.activities);
  const activeCompleted = completed.filter((c) => isActive(c.category));
  const byCategory = Object.fromEntries([...ACTIVE_CATEGORIES, 'rest', 'other'].map((c) => [c, 0])) as Record<ActivityCategory, number>;
  for (const c of completed) byCategory[c.category] = (byCategory[c.category] ?? 0) + 1;

  const activeDays = new Set(activeCompleted.map((c) => c.date));
  const activeWeeks = new Set(activeCompleted.map((c) => startOfWeek(c.date, weekStartsOn)));
  const activeMonths = new Set(activeCompleted.map((c) => monthKey(c.date)));

  const dayStreak = runs(activeDays, (k) => addDays(k, -1), today);
  const weekStreak = runs(activeWeeks, (k) => addDays(k, -7), startOfWeek(today, weekStartsOn));

  const doneWorkouts = data.workouts.filter((w) => w.status === 'completed');
  let setsCompleted = 0;
  const exerciseIds = new Set<string>();
  for (const w of doneWorkouts) for (const e of w.exercises) {
    const done = e.sets.filter((s) => s.completed).length;
    setsCompleted += done;
    if (done) exerciseIds.add(e.exerciseId);
  }
  const gymEx = [...exerciseIds].filter((id) => !/stretch|pose|opener|cat-cow|circles|rotation|foam|greatest/.test(id));

  const checkinDays = new Set(data.wellness.map((w) => w.date));
    const sleepDays = new Set(data.wellness.filter((w) => typeof w.sleepHours === 'number' && w.sleepHours > 0).map((w) => w.date));
  const restDays = new Set<DateKey>([
    ...completed.filter((c) => c.category === 'rest').map((c) => c.date),
    ...data.wellness.filter((w) => w.isRestDay).map((w) => w.date),
  ]);

  // A balanced week has strength, cardio-style and recovery/flexibility work.
  const weekGroups = new Map<string, Set<string>>();
  for (const c of completed) {
    const wk = startOfWeek(c.date, weekStartsOn);
    const g = categoryMeta(c.category).group;
    const bucket = g === 'strength' ? 'strength' : g === 'cardio' || g === 'play' ? 'cardio' : g === 'flex' || g === 'recovery' ? 'recover' : 'other';
    if (!weekGroups.has(wk)) weekGroups.set(wk, new Set());
    weekGroups.get(wk)!.add(bucket);
  }
  for (const d of restDays) {
    const wk = startOfWeek(d, weekStartsOn);
    if (!weekGroups.has(wk)) weekGroups.set(wk, new Set());
    weekGroups.get(wk)!.add('recover');
  }
  const balancedWeeks = [...weekGroups.values()].filter((s) => s.has('strength') && s.has('cardio') && s.has('recover')).length;

  const totalXp = data.ledger.reduce((s, e) => s + e.xp, 0);
  const totalCoinsEarned = data.ledger.reduce((s, e) => s + e.coins, 0);
  const plannedAhead = data.activities.filter((a) => !a.workoutId && diffDays(a.date, dateOf(a.createdAt)) >= 1).length;

  return {
    completed,
    activeCompleted,
    totalCompleted: activeCompleted.length,
    byCategory,
    distinctCategories: ACTIVE_CATEGORIES.filter((c) => byCategory[c] > 0).length,
    activeMinutes: activeCompleted.reduce((s, c) => s + c.durationMin, 0),
    distanceKm: completed.reduce((s, c) => s + c.distanceKm, 0),
    activeDays,
    activeWeeks,
    activeMonths,
    weekStreak,
    dayStreak,
    workoutsCompleted: doneWorkouts.length,
    setsCompleted,
    distinctExercises: exerciseIds.size,
    distinctGymExercises: gymEx.length,
    templates: data.templates.length,
    customExercises: data.customExercises.length,
    plannedAhead,
    recurringPlans: data.activities.filter((a) => !!a.recurrence).length,
    checkins: checkinDays.size,
    checkinStreak: runs(checkinDays, (k) => addDays(k, -1), today),
    sleepStreak: runs(sleepDays, (k) => addDays(k, -1), today),
    sleepLogs: sleepDays.size,
    hydrationDays: data.wellness.filter((w) => (w.hydrationGlasses ?? 0) > 0).length,
    restDays,
    earlyBird: activeCompleted.filter((c) => { const m = timeToMinutes(c.startTime); return m !== null && m < 8 * 60; }).length,
    nightOwl: activeCompleted.filter((c) => { const m = timeToMinutes(c.startTime); return m !== null && m >= 20 * 60; }).length,
    weekendDays: new Set(activeCompleted.filter((c) => [0, 6].includes(weekday(c.date))).map((c) => c.date)).size,
    notesWritten: data.activities.filter((a) => a.notes?.trim()).length + data.wellness.filter((w) => w.notes?.trim()).length,
    balancedWeeks,
    // Counted from the append-only ledger so deleting challenge history never moves progress backwards.
    challengesCompleted: data.ledger.filter((e) => e.kind === 'challenge').length,
    milestonesCompleted: data.milestones.filter((m) => !!m.completedAt).length,
    totalXp,
    totalCoinsEarned,
    level: levelFromXp(totalXp),
    itemsOwned: data.inventory.filter((i) => i.source !== 'starter').length,
    itemsEquipped: Object.values(data.mascot?.equipped ?? {}).filter((id) => id && data.inventory.some((i) => i.id === id && i.source !== 'starter')).length,
    exported: !!data.settings?.lastExportAt,
    unlockedCount: data.unlocks.length,
  };
}

function dateOf(ms: number): DateKey {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Recovery status from the most recent check-in. Informational, not medical. */
export function recoveryStatus(entry?: WellnessEntry): { level: 'fresh' | 'steady' | 'easy' | 'unknown'; label: string; detail: string } {
  if (!entry) return { level: 'unknown', label: 'No check-in yet', detail: 'A quick check-in helps you notice how you feel today.' };
  const signals: number[] = [];
  if (entry.energy) signals.push(entry.energy);
  if (entry.sleepQuality) signals.push(entry.sleepQuality);
  if (entry.soreness) signals.push(6 - entry.soreness);
  if (entry.mood) signals.push(entry.mood);
  if (!signals.length) return { level: 'unknown', label: 'Check-in saved', detail: 'Add energy, sleep or soreness to see a recovery note.' };
  const avg = signals.reduce((a, b) => a + b, 0) / signals.length;
  if (entry.isRestDay) return { level: 'easy', label: 'Rest day', detail: 'Recovery is part of the plan. Enjoy it.' };
  if (avg >= 3.8) return { level: 'fresh', label: 'Feeling fresh', detail: 'You reported good energy. Have fun out there.' };
  if (avg >= 2.6) return { level: 'steady', label: 'Steady', detail: 'A normal day. Listen to your body as you go.' };
  return { level: 'easy', label: 'Take it easy', detail: 'You reported feeling low on energy. Gentle movement or rest are both great choices.' };
}
