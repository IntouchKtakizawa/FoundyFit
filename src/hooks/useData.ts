import { useEffect, useState, useSyncExternalStore } from 'react';
import { data, type Repositories } from '@/data';
import { defaultSettings } from '@/domain/defaults';
import { levelProgress } from '@/domain/xp';
import type { DataSnapshot } from '@/domain/stats';
import { todayKey } from '@/lib/date';

/**
 * Subscribes a component to a repository query. Re-runs automatically when the
 * underlying data changes (Dexie liveQuery locally, snapshot listeners later).
 */
export function useData<T>(query: (r: Repositories) => Promise<T>, deps: unknown[] = []): T | undefined {
  const [value, setValue] = useState<T | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    const unsub = data.observe(query, (v) => { if (alive) setValue(v); }, (e) => console.error('[FoundyFit] query failed', e));
    return () => { alive = false; unsub(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}

export const useSettings = () => useData((r) => r.settings.get()) ?? defaultSettings(0);
export const useSettingsLoaded = () => useData((r) => r.settings.get());
export const useProfile = () => useData((r) => r.profile.get());
export const useMascot = () => useData((r) => r.mascot.get());
export const useActivities = () => useData((r) => r.activities.list());
export const useWellness = () => useData((r) => r.wellness.list());
export const useWorkouts = () => useData((r) => r.workouts.list());
export const useLedger = () => useData((r) => r.rewards.ledger());
export const useInventory = () => useData((r) => r.rewards.inventory());
export const useBalance = () => useData((r) => r.rewards.balance());
export const useNotifications = () => useData((r) => r.notifications.list());

export function useXp() {
  const ledger = useLedger();
  const total = (ledger ?? []).reduce((s, e) => s + e.xp, 0);
  return { loaded: !!ledger, total, ...levelProgress(total) };
}

export function useSnapshot(): DataSnapshot | undefined {
  return useData(async (r) => {
    const [activities, workouts, templates, customExercises, wellness, challenges, milestones, ledger, unlocks, inventory, mascot, settings] = await Promise.all([
      r.activities.list(), r.workouts.list(), r.templates.list(), r.exercises.list(), r.wellness.list(), r.challenges.list(),
      r.milestones.list(), r.rewards.ledger(), r.achievements.list(), r.rewards.inventory(), r.mascot.get(), r.settings.get(),
    ]);
    return { activities, workouts, templates, customExercises, wellness, challenges, milestones, ledger, unlocks, inventory, mascot, settings };
  });
}

// A shared ticking clock (one interval for the whole app).
const listeners = new Set<() => void>();
let nowValue = Date.now();
let timer: ReturnType<typeof setInterval> | undefined;
function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) timer = setInterval(() => { nowValue = Date.now(); listeners.forEach((l) => l()); }, 1000);
  return () => { listeners.delete(cb); if (!listeners.size && timer) { clearInterval(timer); timer = undefined; } };
}
export function useNow(): number {
  return useSyncExternalStore(subscribe, () => nowValue, () => nowValue);
}

/** Today's date key; updates when the day rolls over while the app is open. */
export function useToday(): string {
  const now = useNow();
  return todayKey(new Date(Math.floor(now / 60000) * 60000));
}
