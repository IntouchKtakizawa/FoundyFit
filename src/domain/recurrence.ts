import type { Activity, Occurrence, Recurrence } from './types';
import { addDays, addMonths, diffDays, formatDate, getFormatLocale, startOfWeek, weekday, type DateKey } from '@/lib/date';
import { t } from '@/i18n';

const MAX_ITERATIONS = 5000;

/**
 * Expands an activity into the occurrence dates that fall inside [from, to].
 * Recurring rules are expanded on demand; nothing is materialised in storage.
 */
export function occurrenceDates(activity: Pick<Activity, 'date' | 'recurrence' | 'skippedOn'>, from: DateKey, to: DateKey): DateKey[] {
  const skipped = new Set(activity.skippedOn ?? []);
  const rule = activity.recurrence;
  if (!rule) {
    return activity.date >= from && activity.date <= to && !skipped.has(activity.date) ? [activity.date] : [];
  }
  const out: DateKey[] = [];
  let produced = 0;
  const stop = rule.until && rule.until < to ? rule.until : to;
  for (const d of iterateRule(activity.date, rule, stop)) {
    produced++;
    if (rule.count && produced > rule.count) break;
    if (d >= from && !skipped.has(d)) out.push(d);
  }
  return out;
}

function* iterateRule(start: DateKey, rule: Recurrence, stop: DateKey): Generator<DateKey> {
  const interval = Math.max(1, Math.floor(rule.interval || 1));
  let guard = 0;
  if (rule.freq === 'daily') {
    for (let d = start; d <= stop && guard++ < MAX_ITERATIONS * 4; d = addDays(d, interval)) yield d;
    return;
  }
  if (rule.freq === 'monthly') {
    for (let i = 0; guard++ < MAX_ITERATIONS; i += interval) {
      const d = addMonths(start, i);
      if (d > stop) return;
      yield d;
    }
    return;
  }
  // weekly
  const days = (rule.byWeekday && rule.byWeekday.length ? [...new Set(rule.byWeekday)] : [weekday(start)]).sort((a, b) => a - b);
  const anchor = startOfWeek(start, 0); // Sunday-based weeks keep byWeekday indices simple
  for (let w = 0; guard++ < MAX_ITERATIONS; w += interval) {
    const weekStart = addDays(anchor, w * 7);
    if (weekStart > stop) return;
    for (const wd of days) {
      const d = addDays(weekStart, wd);
      if (d < start) continue;
      if (d > stop) return;
      yield d;
    }
  }
}

export function expandOccurrences(activities: Activity[], from: DateKey, to: DateKey): Occurrence[] {
  const out: Occurrence[] = [];
  for (const a of activities) {
    const done = new Set(a.completedOn ?? []);
    for (const date of occurrenceDates(a, from, to)) {
      out.push({ activity: a, date, completed: done.has(date), key: `${a.id}:${date}` });
    }
  }
  return out.sort((x, y) => (x.date === y.date ? (x.activity.startTime ?? '99').localeCompare(y.activity.startTime ?? '99') : x.date.localeCompare(y.date)));
}

export function isOccurrenceOf(activity: Activity, date: DateKey): boolean {
  return occurrenceDates(activity, date, date).length === 1;
}

export function describeRecurrence(rule?: Recurrence): string {
  if (!rule) return t('Does not repeat');
  const n = Math.max(1, rule.interval || 1);
  let base: string;
  if (rule.freq === 'daily') base = n === 1 ? t('Every day') : t('Every {n} days', { n });
  else if (rule.freq === 'monthly') base = n === 1 ? t('Every month') : t('Every {n} months', { n });
  else {
    const wd = rule.byWeekday?.length
      ? rule.byWeekday.slice().sort().map((d) => new Intl.DateTimeFormat(getFormatLocale(), { weekday: 'short' }).format(new Date(2026, 10, 1 + d))).join(', ')
      : '';
    base = n === 1 ? (wd ? t('Every week on {days}', { days: wd }) : t('Every week')) : (wd ? t('Every {n} weeks on {days}', { n, days: wd }) : t('Every {n} weeks', { n }));
  }
  if (rule.until) base += t(', until {date}', { date: formatDate(rule.until, { month: 'short', day: 'numeric', year: 'numeric' }) });
  else if (rule.count) base += t(', {n} times', { n: rule.count });
  return base;
}

/** Days between two keys, exported for components that show "in 3 days". */
export const daysUntil = (key: DateKey, today: DateKey) => diffDays(key, today);
