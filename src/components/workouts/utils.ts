import { useMemo } from 'react';
import type { Exercise, ExerciseSet, TrackingType, Workout } from '@/domain/types';
import { EXERCISES } from '@/domain/catalog/exercises';
import { useData } from '@/hooks/useData';
import { displayDistance, displayWeight, distanceUnit, weightUnit, type Units } from '@/lib/units';
import { formatClock } from '@/lib/date';
import { t } from '@/i18n';

/** Built-in exercise names are translated; custom names are user content and shown as typed. */
export const exName = (ex: Pick<Exercise, 'name' | 'custom'>) => (ex.custom ? ex.name : t(ex.name));
/** The default workout name is translated; names the user typed are not. */
export const woName = (w: { name: string }) => (w.name === 'Workout' ? t('Workout') : w.name);

/** Built-in library merged with the user's custom exercises. */
export function useAllExercises(): { list: Exercise[]; map: Map<string, Exercise> } {
  const custom = useData((r) => r.exercises.list());
  return useMemo(() => {
    const list = [...EXERCISES, ...(custom ?? [])].sort((a, b) => a.name.localeCompare(b.name));
    return { list, map: new Map(list.map((e) => [e.id, e])) };
  }, [custom]);
}

export const UNKNOWN_EXERCISE = (id: string): Exercise => ({ id, name: 'Removed exercise', custom: false, category: 'strength', muscles: [], equipment: 'other', tracking: 'weight_reps' });

export function parseClock(text: string): number | undefined {
  const t = text.trim();
  if (!t) return undefined;
  if (/^\d+$/.test(t)) return Number(t);
  const parts = t.split(':').map((p) => Number(p));
  if (parts.some((p) => Number.isNaN(p))) return undefined;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

export function describeSet(s: ExerciseSet, tracking: TrackingType, units: Units): string {
  const w = displayWeight(s.weightKg, units);
  switch (tracking) {
    case 'weight_reps': return `${s.reps ?? 0} × ${w ?? 0} ${weightUnit(units)}`;
    case 'reps': return t('{n} reps', { n: s.reps ?? 0 });
    case 'duration': return formatClock(s.durationSec ?? 0);
    case 'distance_duration': return `${displayDistance(s.distanceKm, units) ?? 0} ${distanceUnit(units)} · ${formatClock(s.durationSec ?? 0)}`;
  }
}

/** Compact summary of completed sets, e.g. "3×8 @ 40 kg". */
export function summarizeSets(sets: ExerciseSet[], tracking: TrackingType, units: Units): string {
  const done = sets.filter((s) => s.completed);
  if (!done.length) return t('No sets completed');
  if (tracking === 'weight_reps') {
    const same = done.every((s) => s.reps === done[0].reps && s.weightKg === done[0].weightKg);
    if (same) return `${done.length}×${done[0].reps ?? 0} @ ${displayWeight(done[0].weightKg, units) ?? 0} ${weightUnit(units)}`;
    const top = done.reduce((a, b) => ((b.weightKg ?? 0) > (a.weightKg ?? 0) ? b : a));
    return t('{sets} sets · top {weight} {unit} × {reps}', { sets: done.length, weight: displayWeight(top.weightKg, units) ?? 0, unit: weightUnit(units), reps: top.reps ?? 0 });
  }
  if (tracking === 'reps') {
    const same = done.every((s) => s.reps === done[0].reps);
    return same ? t('{sets}×{reps} reps', { sets: done.length, reps: done[0].reps ?? 0 }) : t('{sets} sets · {reps} reps', { sets: done.length, reps: done.reduce((s, x) => s + (x.reps ?? 0), 0) });
  }
  if (tracking === 'duration') return `${done.length} × ${formatClock(done[0].durationSec ?? 0)}${done.length > 1 ? '' : ''}`;
  const dist = done.reduce((s, x) => s + (x.distanceKm ?? 0), 0);
  const dur = done.reduce((s, x) => s + (x.durationSec ?? 0), 0);
  return `${displayDistance(dist, units) ?? 0} ${distanceUnit(units)} · ${formatClock(dur)}`;
}

/** Most recent completed workout (other than `excludeId`) that included the exercise. */
export function lastPerformance(exerciseId: string, workouts: Workout[], excludeId?: string) {
  const past = workouts
    .filter((w) => w.status === 'completed' && w.id !== excludeId)
    .sort((a, b) => b.startedAt - a.startedAt);
  for (const w of past) {
    const ex = w.exercises.find((e) => e.exerciseId === exerciseId && e.sets.some((s) => s.completed));
    if (ex) return { workout: w, sets: ex.sets };
  }
  return undefined;
}

export interface ExerciseSession { date: string; value: number; sets: ExerciseSet[] }

/** Per-session metric for charts: top weight, total reps, total minutes or total distance. */
export function exerciseHistory(ex: Exercise, workouts: Workout[]): ExerciseSession[] {
  const out: ExerciseSession[] = [];
  for (const w of workouts.filter((x) => x.status === 'completed').sort((a, b) => a.startedAt - b.startedAt)) {
    const sets = w.exercises.filter((e) => e.exerciseId === ex.id).flatMap((e) => e.sets).filter((s) => s.completed);
    if (!sets.length) continue;
    let value = 0;
    if (ex.tracking === 'weight_reps') value = Math.max(...sets.map((s) => s.weightKg ?? 0));
    else if (ex.tracking === 'reps') value = sets.reduce((s, x) => s + (x.reps ?? 0), 0);
    else if (ex.tracking === 'duration') value = sets.reduce((s, x) => s + (x.durationSec ?? 0), 0) / 60;
    else value = sets.reduce((s, x) => s + (x.distanceKm ?? 0), 0);
    out.push({ date: w.date, value, sets });
  }
  return out;
}

export function metricLabel(tracking: TrackingType, units: Units): string {
  if (tracking === 'weight_reps') return t('Top weight ({unit})', { unit: weightUnit(units) });
  if (tracking === 'reps') return t('Total reps');
  if (tracking === 'duration') return t('Total minutes');
  return t('Distance ({unit})', { unit: distanceUnit(units) });
}

export function workoutStats(w: Workout) {
  const sets = w.exercises.flatMap((e) => e.sets);
  const done = sets.filter((s) => s.completed).length;
  const minutes = w.endedAt ? Math.max(1, Math.round((w.endedAt - w.startedAt) / 60000)) : 0;
  return { sets: sets.length, done, minutes, exercises: w.exercises.length };
}
