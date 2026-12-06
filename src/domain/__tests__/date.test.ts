import { describe, it, expect } from 'vitest';
import { addDays, addMonths, diffDays, endOfMonth, isDateKey, startOfWeek, toDateKey, weekday } from '@/lib/date';

describe('local date keys', () => {
  it('formats using local components, not UTC', () => {
    // 00:30 local time must stay on the same local day regardless of timezone.
    const d = new Date(2026, 11, 6, 0, 30);
    expect(toDateKey(d)).toBe('2026-12-06');
    const late = new Date(2026, 11, 6, 23, 45);
    expect(toDateKey(late)).toBe('2026-12-06');
  });
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });
  it('clamps month arithmetic to the last day', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(endOfMonth('2028-02-10')).toBe('2028-02-29');
  });
  it('computes week starts for Monday and Sunday weeks', () => {
    expect(weekday('2026-12-06')).toBe(0); // Sunday
    expect(startOfWeek('2026-12-06', 1)).toBe('2026-11-30');
    expect(startOfWeek('2026-12-06', 0)).toBe('2026-12-06');
  });
  it('diffs whole days and validates keys', () => {
    expect(diffDays('2026-03-30', '2026-03-28')).toBe(2);
    expect(isDateKey('2026-02-30')).toBe(false);
    expect(isDateKey('2026-02-28')).toBe(true);
  });
});
