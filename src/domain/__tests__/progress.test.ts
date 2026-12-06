import { describe, it, expect } from 'vitest';
import { buildStats, recoveryStatus, type DataSnapshot } from '../stats';
import { challengeProgress, currentOffers } from '../challenges';
import { ACHIEVEMENT_MAP } from '../catalog/achievements';
import type { Activity } from '../types';

const act = (id: string, category: Activity['category'], date: string, completedOn: string[] = [date], extra: Partial<Activity> = {}): Activity => ({
  id, name: id, category, date, durationMin: 30, completedOn, skippedOn: [], createdAt: 0, updatedAt: 0, schemaVersion: 1, ...extra,
});

const snap = (activities: Activity[], extra: Partial<DataSnapshot> = {}): DataSnapshot => ({
  activities, workouts: [], templates: [], customExercises: [], wellness: [], challenges: [], milestones: [], ledger: [], unlocks: [], inventory: [], ...extra,
});

describe('derived stats', () => {
  it('counts completions per occurrence and ignores un-completed ones', () => {
    const s = buildStats(snap([
      act('a', 'running', '2026-12-01'),
      act('b', 'swimming', '2026-12-02', []),
      act('c', 'walking', '2026-12-01', ['2026-12-01', '2026-12-02'], { recurrence: { freq: 'daily', interval: 1 } }),
    ]), '2026-12-06');
    expect(s.totalCompleted).toBe(3);
    expect(s.byCategory.swimming).toBe(0);
    expect(s.distinctCategories).toBe(2);
  });
  it('does not count rest days as active, but records them as recovery', () => {
    const s = buildStats(snap([act('r', 'rest', '2026-12-03')]), '2026-12-06');
    expect(s.totalCompleted).toBe(0);
    expect(s.restDays.has('2026-12-03')).toBe(true);
  });
  it('computes weekly streaks', () => {
    const s = buildStats(snap([act('1', 'gym', '2026-11-17'), act('2', 'gym', '2026-11-24'), act('3', 'gym', '2026-12-01')]), '2026-12-06');
    expect(s.weekStreak.longest).toBe(3);
    expect(s.weekStreak.current).toBe(3);
  });
  it('drives achievement progress', () => {
    const s = buildStats(snap([act('1', 'swimming', '2026-12-01')]), '2026-12-06');
    expect(ACHIEVEMENT_MAP['first-steps'].progress(s)).toEqual({ current: 1, target: 1 });
    expect(ACHIEVEMENT_MAP['aqua-adventurer'].progress(s).current).toBe(1);
    expect(ACHIEVEMENT_MAP['explorer'].progress(s)).toEqual({ current: 1, target: 5 });
  });
});

describe('challenges', () => {
  it('measures progress only inside the challenge window', () => {
    const s = buildStats(snap([act('1', 'stretching', '2026-12-01'), act('2', 'mobility', '2026-12-03'), act('3', 'stretching', '2026-11-20')]), '2026-12-06');
    const p = challengeProgress({ metric: 'stretch_sessions', startDate: '2026-11-30', endDate: '2026-12-06', target: 2 }, { completed: s.completed, workouts: [], wellness: [] });
    expect(p).toMatchObject({ current: 2, done: true });
  });
  it('offers a deterministic set per period', () => {
    const a = currentOffers('2026-12-06');
    const b = currentOffers('2026-12-06');
    expect(a.map((o) => o.template.id)).toEqual(b.map((o) => o.template.id));
    expect(a.filter((o) => o.template.period === 'daily')).toHaveLength(3);
    expect(a.filter((o) => o.template.period === 'weekly')).toHaveLength(3);
    expect(a.filter((o) => o.template.period === 'monthly')).toHaveLength(2);
  });
});

describe('recovery status', () => {
  it('is gentle and never alarming', () => {
    const low = recoveryStatus({ id: 'w', date: '2026-12-06', energy: 1, sleepQuality: 2, soreness: 5, createdAt: 0, updatedAt: 0, schemaVersion: 1 });
    expect(low.level).toBe('easy');
    expect(low.detail).not.toMatch(/injur|danger|warning|diagnos/i);
  });
});
