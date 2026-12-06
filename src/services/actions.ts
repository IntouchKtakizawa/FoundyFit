import { t as tr } from '@/i18n';
// High-level user actions. Pages call these instead of writing to
// repositories directly, so rewards, notifications and progress stay correct.
import { repos } from '@/data';
import {
  SCHEMA_VERSION, type Activity, type Challenge, type ChallengeMetric, type CustomExercise, type Mascot, type MascotSlot,
  type Milestone, type Reward, type ShopItem, type UserProfile, type UserSettings, type WellnessEntry, type Workout,
  type WorkoutExercise, type WorkoutTemplate, type ExerciseSet,
} from '@/domain/types';
import { activityXp, COIN_RULES, XP_RULES, levelFromXp } from '@/domain/xp';
import { categoryMeta } from '@/domain/catalog/activities';
import { SHOP_MAP, STARTER_ITEMS, isSeasonalAvailable } from '@/domain/catalog/shop';
import type { ChallengeOffer } from '@/domain/challenges';
import { CHALLENGE_TEMPLATES } from '@/domain/catalog/challenges';
import { defaultMascot, defaultProfile, defaultSettings, stamp } from '@/domain/defaults';
import { EXERCISES } from '@/domain/catalog/exercises';
import { addDays, todayKey, toDateKey, type DateKey } from '@/lib/date';
import { uid } from '@/lib/id';
import { syncProgress } from './engine';
import { notify } from './notify';
import { useUi } from '@/store/ui';

const now = () => Date.now();
const ui = () => useUi.getState();

// ---------------------------------------------------------------- onboarding
export interface OnboardingInput {
  profile: Pick<UserProfile, 'displayName' | 'avatar' | 'preferredActivities' | 'goals'>;
  settings: Partial<Pick<UserSettings, 'theme' | 'units' | 'weekStartsOn'>> & { notifications?: Partial<UserSettings['notifications']> };
  mascot: Pick<Mascot, 'name' | 'color'>;
}

export async function completeOnboarding(input: OnboardingInput) {
  const t = now();
  const base = { ...defaultSettings(t), language: (await repos.settings.get()).language ?? 'system' };
  const settings: UserSettings = {
    ...base,
    ...input.settings,
    notifications: { ...base.notifications, ...(input.settings.notifications ?? {}) },
  };
  await repos.settings.save(settings);
  await repos.profile.save({ ...defaultProfile(t), ...input.profile, displayName: input.profile.displayName.trim() || 'Friend', onboardedAt: t });
  await repos.mascot.save({ ...defaultMascot(t), ...input.mascot, name: input.mascot.name.trim() || 'Foundy' });
  for (const id of STARTER_ITEMS) await repos.rewards.grant(id, 'starter');
  await repos.rewards.award({ key: 'welcome', kind: 'welcome', label: 'Welcome to FoundyFit', xp: 0, coins: COIN_RULES.welcome }, todayKey());
  await notify('n:welcome', 'reward', tr('Welcome to FoundyFit!'), tr('You received {n} FoundyCoins to spend in the shop.', { n: COIN_RULES.welcome }), '/rewards');
  await syncProgress({ quiet: true });
}

export async function saveProfile(patch: Partial<UserProfile>) {
  const cur = (await repos.profile.get()) ?? defaultProfile();
  await repos.profile.save({ ...cur, ...patch, updatedAt: now() });
}

export async function saveSettings(patch: Partial<UserSettings>) {
  const cur = await repos.settings.get();
  await repos.settings.save({ ...cur, ...patch, updatedAt: now() });
}

// ---------------------------------------------------------------- activities
export type ActivityInput = Omit<Activity, 'id' | 'createdAt' | 'updatedAt' | 'schemaVersion' | 'completedOn' | 'skippedOn'> & {
  id?: string;
  completedOn?: DateKey[];
  skippedOn?: DateKey[];
};

export async function saveActivity(input: ActivityInput, opts: { completeNow?: boolean } = {}): Promise<Activity> {
  const existing = input.id ? await repos.activities.get(input.id) : undefined;
  const t = now();
  const activity: Activity = {
    ...existing,
    ...input,
    id: existing?.id ?? input.id ?? uid('act'),
    name: input.name.trim() || categoryMeta(input.category).label,
    durationMin: Math.max(0, Math.round(input.durationMin || 0)),
    completedOn: input.completedOn ?? existing?.completedOn ?? [],
    skippedOn: input.skippedOn ?? existing?.skippedOn ?? [],
    createdAt: existing?.createdAt ?? t,
    updatedAt: t,
    schemaVersion: SCHEMA_VERSION,
  };
  await repos.activities.put(activity);
  if (opts.completeNow) await completeOccurrence(activity.id, activity.date);
  else await syncProgress({ quiet: true });
  return activity;
}

export async function completeOccurrence(activityId: string, date: DateKey) {
  const a = await repos.activities.get(activityId);
  if (!a) return;
  const today = todayKey();
  if (date > today) {
    ui().toast({ title: tr('That one is still in the future'), body: tr('You can complete it on the day.'), tone: 'warn' });
    return;
  }
  if (!a.completedOn.includes(date)) {
    await repos.activities.put({ ...a, completedOn: [...a.completedOn, date], updatedAt: now() });
  }
  const rule = activityXp(a.category);
  const key = a.category === 'rest' ? `recovery:${date}` : `activity:${a.id}:${date}`;
  const entry = await repos.rewards.award({ key, kind: a.category === 'rest' ? 'recovery' : 'activity', label: `${rule.label}: ${a.name}`, xp: rule.xp, coins: rule.coins, refId: a.id }, today);
  ui().cheer('celebrate', 3500);
  if (entry) {
    ui().toast(entry.xp > 0
      ? { title: tr('{name} done!', { name: a.name }), body: tr('+{xp} XP · +{coins} coins', { xp: entry.xp, coins: entry.coins }), tone: 'xp', icon: 'Sparkles' }
      : { title: tr('{name} done!', { name: a.name }), body: tr('You hit today’s XP limit. Rest is part of the plan too.'), tone: 'success', icon: 'Check' });
  } else {
    ui().toast({ title: tr('{name} marked complete', { name: a.name }), tone: 'success', icon: 'Check' });
  }
  await syncProgress();
}

/** Un-checking never removes earned XP; re-checking never awards twice. */
export async function uncompleteOccurrence(activityId: string, date: DateKey) {
  const a = await repos.activities.get(activityId);
  if (!a) return;
  await repos.activities.put({ ...a, completedOn: a.completedOn.filter((d) => d !== date), updatedAt: now() });
  await syncProgress({ quiet: true });
}

export async function deleteActivity(activityId: string) {
  await repos.activities.delete(activityId);
  await syncProgress({ quiet: true });
}

/** Removes one occurrence of a recurring series. */
export async function skipOccurrence(activityId: string, date: DateKey) {
  const a = await repos.activities.get(activityId);
  if (!a) return;
  if (!a.recurrence) return deleteActivity(activityId);
  await repos.activities.put({ ...a, skippedOn: [...new Set([...a.skippedOn, date])], completedOn: a.completedOn.filter((d) => d !== date), updatedAt: now() });
  await syncProgress({ quiet: true });
}

/** Ends a series before `date`, keeping past occurrences. */
export async function endSeriesFrom(activityId: string, date: DateKey) {
  const a = await repos.activities.get(activityId);
  if (!a?.recurrence) return;
  if (date <= a.date) return deleteActivity(activityId);
  await repos.activities.put({ ...a, recurrence: { ...a.recurrence, until: addDays(date, -1), count: undefined }, completedOn: a.completedOn.filter((d) => d < date), updatedAt: now() });
  await syncProgress({ quiet: true });
}

// ---------------------------------------------------------------- wellness
export type CheckinInput = Omit<WellnessEntry, 'id' | 'createdAt' | 'updatedAt' | 'schemaVersion'>;

export async function saveCheckin(input: CheckinInput) {
  const existing = await repos.wellness.byDate(input.date);
  const entry: WellnessEntry = stamp({ ...existing, ...input, id: existing?.id ?? uid('well') });
  await repos.wellness.put(entry);
  const today = todayKey();
  const e = await repos.rewards.award({ key: `checkin:${input.date}`, kind: 'checkin', label: 'Wellness check-in', xp: XP_RULES.checkin, coins: COIN_RULES.checkin, refId: entry.id }, today);
  if (input.isRestDay) {
    await repos.rewards.award({ key: `recovery:${input.date}`, kind: 'recovery', label: 'Recovery day recorded', xp: XP_RULES.recovery, coins: COIN_RULES.recovery, refId: entry.id }, today);
  }
  ui().toast(e ? { title: tr('Check-in saved'), body: e.xp ? tr('+{xp} XP · thanks for checking in', { xp: e.xp }) : tr('Thanks for checking in'), tone: 'xp', icon: 'HeartHandshake' } : { title: tr('Check-in updated'), tone: 'success', icon: 'Check' });
  await syncProgress();
  return entry;
}

export async function deleteCheckin(id: string) {
  await repos.wellness.delete(id);
  await syncProgress({ quiet: true });
}

// ---------------------------------------------------------------- workouts
export function newSet(prev?: ExerciseSet): ExerciseSet {
  return { id: uid('set'), weightKg: prev?.weightKg, reps: prev?.reps, durationSec: prev?.durationSec, distanceKm: prev?.distanceKm, completed: false };
}

export async function startWorkout(opts: { name?: string; template?: WorkoutTemplate; copyOf?: Workout } = {}): Promise<Workout> {
  const active = await repos.workouts.active();
  if (active) return active;
  let exercises: WorkoutExercise[] = [];
  if (opts.template) {
    exercises = opts.template.exercises.map((te) => ({
      id: uid('we'), exerciseId: te.exerciseId,
      sets: Array.from({ length: Math.max(1, te.sets) }, () => ({ id: uid('set'), weightKg: te.weightKg, reps: te.reps, durationSec: te.durationSec, distanceKm: te.distanceKm, completed: false })),
    }));
    await repos.templates.put({ ...opts.template, lastUsedAt: now(), updatedAt: now() });
  } else if (opts.copyOf) {
    exercises = opts.copyOf.exercises.map((we) => ({ id: uid('we'), exerciseId: we.exerciseId, notes: we.notes, sets: we.sets.map((s) => ({ ...s, id: uid('set'), completed: false })) }));
  }
  const t = now();
  const w: Workout = {
    id: uid('wo'), name: opts.name ?? opts.template?.name ?? opts.copyOf?.name ?? 'Workout', status: 'active', startedAt: t, date: todayKey(),
    exercises, templateId: opts.template?.id, createdAt: t, updatedAt: t, schemaVersion: SCHEMA_VERSION,
  };
  await repos.workouts.put(w);
  ui().cheer('exercise', 5000);
  return w;
}

export async function updateWorkout(w: Workout) {
  await repos.workouts.put({ ...w, updatedAt: now() });
}

export async function discardWorkout(id: string) {
  await repos.workouts.delete(id);
}

export async function finishWorkout(w: Workout): Promise<Workout | null> {
  // A session with no completed sets isn't a workout yet: don't log it or award XP.
  if (!w.exercises.some((e) => e.sets.some((s) => s.completed))) {
    ui().toast({ title: tr('Tick at least one set to finish'), body: tr('Or discard the session if you changed your mind.'), tone: 'warn', icon: 'Info' });
    return null;
  }
  const endedAt = now();
  const done: Workout = { ...w, status: 'completed', endedAt, updatedAt: endedAt };
  const minutes = Math.max(1, Math.round((endedAt - w.startedAt) / 60000));
  const allEx = new Map([...EXERCISES, ...(await repos.exercises.list())].map((e) => [e.id, e]));
  const used = w.exercises.filter((e) => e.sets.some((s) => s.completed)).map((e) => allEx.get(e.exerciseId)?.category);
  const category = used.length && used.every((c) => c === 'stretching') ? 'stretching' : used.length && used.every((c) => c === 'mobility' || c === 'stretching') ? 'mobility' : 'gym';
  const distance = w.exercises.flatMap((e) => e.sets).filter((s) => s.completed).reduce((s, x) => s + (x.distanceKm ?? 0), 0);
  const start = new Date(w.startedAt);
  const activity = await saveActivity({
    name: w.name, category, date: w.date, durationMin: minutes, startTime: `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`,
    distanceKm: distance || undefined, rpe: w.rpe, notes: w.notes, workoutId: w.id,
  });
  done.activityId = activity.id;
  await repos.workouts.put(done);
  await notify(`n:workout:${w.id}`, 'workout', tr('Workout complete'), tr('{name} · {min} min. Remember to rest and refuel.', { name: w.name === 'Workout' ? tr('Workout') : w.name, min: minutes }), '/workouts');
  ui().celebrate({ kind: 'workout', title: tr('Workout complete!'), subtitle: `${w.name === 'Workout' ? tr('Workout') : w.name} · ${tr('{n} min', { n: minutes })}`, icon: 'Dumbbell' });
  await completeOccurrence(activity.id, activity.date);
  return done;
}

export async function deleteWorkout(w: Workout) {
  await repos.workouts.delete(w.id);
  const act = await repos.activities.byWorkout(w.id);
  if (act) await repos.activities.delete(act.id);
  await syncProgress({ quiet: true });
}

export async function saveTemplate(t: Omit<WorkoutTemplate, 'createdAt' | 'updatedAt' | 'schemaVersion' | 'id'> & { id?: string }) {
  const existing = t.id ? await repos.templates.get(t.id) : undefined;
  const rec: WorkoutTemplate = stamp({ ...existing, ...t, id: existing?.id ?? uid('tpl'), name: t.name.trim() || 'My routine' });
  await repos.templates.put(rec);
  await syncProgress();
  return rec;
}

export function templateFromWorkout(w: Workout): Omit<WorkoutTemplate, 'id' | 'createdAt' | 'updatedAt' | 'schemaVersion'> {
  return {
    name: w.name,
    notes: w.notes,
    exercises: w.exercises.map((e) => {
      const first = e.sets[0];
      return { exerciseId: e.exerciseId, sets: e.sets.length || 1, reps: first?.reps, weightKg: first?.weightKg, durationSec: first?.durationSec, distanceKm: first?.distanceKm };
    }),
  };
}

export async function deleteTemplate(id: string) {
  await repos.templates.delete(id);
}

export async function saveCustomExercise(e: Omit<CustomExercise, 'createdAt' | 'updatedAt' | 'schemaVersion' | 'custom' | 'id'> & { id?: string }) {
  const existing = e.id ? await repos.exercises.get(e.id) : undefined;
  const rec: CustomExercise = stamp({ ...existing, ...e, id: existing?.id ?? uid('cex'), custom: true as const, name: e.name.trim() });
  await repos.exercises.put(rec);
  await syncProgress();
  return rec;
}

export async function deleteCustomExercise(id: string) {
  await repos.exercises.delete(id);
}

// ---------------------------------------------------------------- challenges
export async function joinChallenge(offer: ChallengeOffer, target: number, reminder = false) {
  const existing = await repos.challenges.byPeriod(offer.template.id, offer.periodKey);
  if (existing && existing.status !== 'left') return existing;
  const t = offer.template;
  const tgt = Math.max(t.minTarget ?? 1, Math.min(t.maxTarget ?? 999, Math.round(target)));
  const c: Challenge = stamp({
    ...existing,
    id: existing?.id ?? uid('ch'), templateId: t.id, periodKey: offer.periodKey, title: t.title, description: t.description, icon: t.icon,
    period: t.period, metric: t.metric, target: tgt, startDate: offer.start, endDate: offer.end, status: 'active' as const,
    rewardXp: offer.rewardXp, rewardCoins: offer.rewardCoins, reminder,
  });
  await repos.challenges.put(c);
  ui().toast({ title: tr('Challenge joined'), body: tr(t.title), tone: 'success', icon: 'Flag' });
  await syncProgress();
  return c;
}

export async function createCustomChallenge(input: { title: string; description?: string; metric: ChallengeMetric; target: number; startDate: DateKey; endDate: DateKey; reminder?: boolean }) {
  const c: Challenge = stamp({
    id: uid('ch'), title: input.title.trim() || 'My challenge', description: input.description?.trim() || 'A personal challenge.', icon: 'Target',
    period: 'custom' as const, metric: input.metric, target: Math.max(1, Math.round(input.target)), startDate: input.startDate,
    endDate: input.endDate < input.startDate ? input.startDate : input.endDate, status: 'active' as const,
    rewardXp: XP_RULES.challenge.custom, rewardCoins: COIN_RULES.challenge.custom, reminder: input.reminder,
  });
  await repos.challenges.put(c);
  await syncProgress();
  return c;
}

export async function updateChallenge(c: Challenge, patch: Partial<Pick<Challenge, 'target' | 'reminder' | 'title' | 'description' | 'endDate'>>) {
  if (c.status !== 'active') return;
  const tpl = c.templateId ? CHALLENGE_TEMPLATES.find((t) => t.id === c.templateId) : undefined;
  const target = Math.max(tpl?.minTarget ?? 1, Math.min(tpl?.maxTarget ?? 9999, Math.round(patch.target ?? c.target)));
  await repos.challenges.put({ ...c, ...patch, target, updatedAt: now() });
  await syncProgress();
}

/** Leaving is always free. No penalties, no lost XP. */
export async function leaveChallenge(c: Challenge) {
  await repos.challenges.put({ ...c, status: 'left', updatedAt: now() });
}

export async function deleteChallenge(id: string) {
  await repos.challenges.delete(id);
}

// ---------------------------------------------------------------- milestones
export async function saveMilestone(m: Omit<Milestone, 'createdAt' | 'updatedAt' | 'schemaVersion' | 'id'> & { id?: string }) {
  const existing = m.id ? await repos.milestones.get(m.id) : undefined;
  const target = Math.max(1, m.target);
  const current = Math.max(0, Math.min(m.current, target));
  const rec: Milestone = stamp({ ...existing, ...m, id: existing?.id ?? uid('ms'), target, current, title: m.title.trim() || 'My milestone' });
  const justDone = current >= target && !existing?.completedAt;
  if (justDone) rec.completedAt = now();
  await repos.milestones.put(rec);
  if (justDone) {
    const e = await repos.rewards.award({ key: `milestone:${rec.id}`, kind: 'milestone', label: `Milestone: ${rec.title}`, xp: XP_RULES.milestone, coins: COIN_RULES.milestone, refId: rec.id }, todayKey());
    if (e) ui().celebrate({ kind: 'milestone', title: rec.title, subtitle: tr('Personal milestone reached'), icon: 'Mountain', xp: e.xp, coins: e.coins });
  }
  await syncProgress();
  return rec;
}

export async function deleteMilestone(id: string) {
  await repos.milestones.delete(id);
}

// ---------------------------------------------------------------- shop & rewards
export type BuyResult = { ok: true } | { ok: false; message: string };

export async function buyItem(item: ShopItem): Promise<BuyResult> {
  const ledger = await repos.rewards.ledger();
  const level = levelFromXp(ledger.reduce((s, e) => s + e.xp, 0));
  if (item.requiresLevel && level < item.requiresLevel) return { ok: false, message: tr('Reach level {level} to unlock this item.', { level: item.requiresLevel }) };
  if (!isSeasonalAvailable(item)) return { ok: false, message: tr('This seasonal item is available in {month}.', { month: tr(item.seasonal ?? '') }) };
  if (!SHOP_MAP[item.id]) return { ok: false, message: tr('Unknown item.') };
  const res = await repos.rewards.buy(item.id, item.name, item.price, { addToInventory: true });
  if (!res.ok) return { ok: false, message: res.reason === 'owned' ? tr('You already own this.') : res.reason === 'insufficient' ? tr('You need {n} more FoundyCoins.', { n: item.price - res.balance }) : tr('That purchase is not valid.') };
  await notify(`n:buy:${res.purchase.id}`, 'reward', tr('New item: {name}', { name: tr(item.name) }), tr('Spent {n} FoundyCoins. Find it in your inventory.', { n: item.price }), '/mascot');
  ui().celebrate({ kind: 'purchase', title: tr(item.name), subtitle: tr('Added to your inventory'), icon: 'ShoppingBag' });
  await syncProgress({ quiet: true });
  return { ok: true };
}

export async function equipMascot(slot: MascotSlot, itemId: string | undefined) {
  const m = await repos.mascot.get();
  if (itemId) {
    const owned = (await repos.rewards.inventory()).some((i) => i.id === itemId);
    if (!owned) return;
  }
  await repos.mascot.save({ ...m, equipped: { ...m.equipped, [slot]: itemId }, updatedAt: now() });
  await syncProgress();
}

export async function saveMascot(patch: Partial<Pick<Mascot, 'name' | 'color'>>) {
  const m = await repos.mascot.get();
  await repos.mascot.save({ ...m, ...patch, updatedAt: now() });
}

export async function savePersonalReward(r: Omit<Reward, 'createdAt' | 'updatedAt' | 'schemaVersion' | 'id' | 'status'> & { id?: string }) {
  const existing = r.id ? await repos.personalRewards.get(r.id) : undefined;
  const rec: Reward = stamp({ ...existing, ...r, id: existing?.id ?? uid('rw'), status: existing?.status ?? ('available' as const), cost: Math.max(0, Math.round(r.cost)), title: r.title.trim() || 'Treat yourself' });
  await repos.personalRewards.put(rec);
  return rec;
}

export async function redeemPersonalReward(r: Reward): Promise<BuyResult> {
  if (r.status === 'redeemed') return { ok: false, message: tr('Already redeemed.') };
  const res = await repos.rewards.buy(`reward:${r.id}`, r.title, r.cost, { addToInventory: false });
  if (!res.ok) return { ok: false, message: res.reason === 'insufficient' ? tr('You need {n} more FoundyCoins.', { n: r.cost - res.balance }) : tr('That reward could not be redeemed.') };
  await repos.personalRewards.put({ ...r, status: 'redeemed', redeemedAt: now(), updatedAt: now() });
  ui().celebrate({ kind: 'purchase', title: r.title, subtitle: tr('Enjoy your reward. You earned it.'), icon: 'Gift' });
  return { ok: true };
}

export async function deletePersonalReward(id: string) {
  await repos.personalRewards.delete(id);
}

// ---------------------------------------------------------------- misc
export async function markExported() {
  await saveSettings({ lastExportAt: now() });
  await syncProgress();
}

export const dayKeyOf = (ms: number) => toDateKey(new Date(ms));

// ---------------------------------------------------------------- Apple Health import
/**
 * Adds workouts read from an Apple Health export as completed activities.
 * Ids are deterministic, so importing the same export twice adds nothing new.
 * Imported sessions count toward achievements, challenges and reports, but
 * don't earn per-activity XP (that rewards logging, not bulk history).
 */
export async function importHealthWorkouts(list: import('@/lib/appleHealth').HealthWorkout[]): Promise<{ added: number; skipped: number }> {
  const existing = new Set((await repos.activities.list()).map((a) => a.id));
  let added = 0;
  const t = now();
  for (const w of list) {
    if (existing.has(w.id)) continue;
    await repos.activities.put({
      id: w.id, name: w.name, category: w.category, date: w.date, startTime: w.startTime, durationMin: w.durationMin, distanceKm: w.distanceKm,
      notes: w.source ? `Apple Health · ${w.source}` : 'Apple Health', completedOn: [w.date], skippedOn: [],
      createdAt: t, updatedAt: t, schemaVersion: SCHEMA_VERSION,
    });
    added++;
  }
  await syncProgress();
  return { added, skipped: list.length - added };
}
