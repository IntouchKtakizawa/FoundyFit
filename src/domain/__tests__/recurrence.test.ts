import { describe, it, expect } from 'vitest';
import { expandOccurrences, occurrenceDates } from '../recurrence';
import type { Activity } from '../types';

const base = (patch: Partial<Activity>): Activity => ({
  id: 'a1', name: 'Run', category: 'running', date: '2026-12-01', durationMin: 30, completedOn: [], skippedOn: [],
  createdAt: 0, updatedAt: 0, schemaVersion: 1, ...patch,
});

describe('recurrence', () => {
  it('returns one-off activities only inside the window', () => {
    expect(occurrenceDates(base({}), '2026-12-01', '2026-12-31')).toEqual(['2026-12-01']);
    expect(occurrenceDates(base({}), '2026-12-02', '2026-12-31')).toEqual([]);
  });
  it('expands daily rules with interval and count', () => {
    const a = base({ recurrence: { freq: 'daily', interval: 2, count: 3 } });
    expect(occurrenceDates(a, '2026-11-01', '2027-01-01')).toEqual(['2026-12-01', '2026-12-03', '2026-12-05']);
  });
  it('expands weekly rules on chosen weekdays and honours until', () => {
    // 2026-12-01 is a Tuesday
    const a = base({ recurrence: { freq: 'weekly', interval: 1, byWeekday: [2, 4], until: '2026-12-10' } });
    expect(occurrenceDates(a, '2026-12-01', '2026-12-31')).toEqual(['2026-12-01', '2026-12-03', '2026-12-08', '2026-12-10']);
  });
  it('skips removed occurrences', () => {
    const a = base({ recurrence: { freq: 'daily', interval: 1 }, skippedOn: ['2026-12-02'] });
    expect(occurrenceDates(a, '2026-12-01', '2026-12-03')).toEqual(['2026-12-01', '2026-12-03']);
  });
  it('tracks completion per occurrence', () => {
    const a = base({ recurrence: { freq: 'daily', interval: 1 }, completedOn: ['2026-12-02'] });
    const occ = expandOccurrences([a], '2026-12-01', '2026-12-03');
    expect(occ.map((o) => o.completed)).toEqual([false, true, false]);
  });
  it('expands monthly rules clamping short months', () => {
    const a = base({ date: '2026-01-31', recurrence: { freq: 'monthly', interval: 1, count: 3 } });
    expect(occurrenceDates(a, '2026-01-01', '2026-12-31')).toEqual(['2026-01-31', '2026-02-28', '2026-03-31']);
  });
});
