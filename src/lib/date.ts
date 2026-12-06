import { t } from '@/i18n';
// All calendar logic uses *local* dates. Never derive a day key from
// toISOString(): for anyone east or west of UTC it lands activities on the
// wrong day and breaks the daily XP caps.

export type DateKey = string; // YYYY-MM-DD in the user's local time zone

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(now: Date = new Date()): DateKey {
  return toDateKey(now);
}

export function parseDateKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function isDateKey(v: unknown): v is DateKey {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  return toDateKey(parseDateKey(v)) === v;
}

export function addDays(key: DateKey, n: number): DateKey {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + n);
  return toDateKey(d);
}

export function addMonths(key: DateKey, n: number): DateKey {
  const d = parseDateKey(key);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toDateKey(d);
}

export function diffDays(a: DateKey, b: DateKey): number {
  // Whole days from b to a. Uses UTC math on the local components so DST
  // transitions don't produce 23/25-hour days.
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86_400_000);
}

export function weekday(key: DateKey): number {
  return parseDateKey(key).getDay(); // 0 = Sunday
}

export function startOfWeek(key: DateKey, weekStartsOn: 0 | 1 = 1): DateKey {
  const wd = weekday(key);
  const delta = (wd - weekStartsOn + 7) % 7;
  return addDays(key, -delta);
}

export function endOfWeek(key: DateKey, weekStartsOn: 0 | 1 = 1): DateKey {
  return addDays(startOfWeek(key, weekStartsOn), 6);
}

export function startOfMonth(key: DateKey): DateKey {
  return key.slice(0, 8) + '01';
}

export function endOfMonth(key: DateKey): DateKey {
  const d = parseDateKey(key);
  return toDateKey(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

export function monthKey(key: DateKey): string {
  return key.slice(0, 7);
}

export function eachDay(from: DateKey, to: DateKey): DateKey[] {
  const out: DateKey[] = [];
  for (let k = from; k <= to; k = addDays(k, 1)) out.push(k);
  return out;
}

export function inRange(key: DateKey, from: DateKey, to: DateKey): boolean {
  return key >= from && key <= to;
}

/** ISO-like week id that respects the user's first day of week. */
export function weekKey(key: DateKey, weekStartsOn: 0 | 1 = 1): string {
  return `W${startOfWeek(key, weekStartsOn)}`;
}

export function timeToMinutes(t?: string): number | null {
  if (!t || !/^\d{1,2}:\d{2}$/.test(t)) return null;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(min: number): string {
  const h = Math.floor(min / 60) % 24;
  return `${pad(h)}:${pad(min % 60)}`;
}

export function formatDuration(minutes: number): string {
  if (!minutes || minutes < 1) return t('{n} min', { n: 0 });
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (!h) return t('{n} min', { n: m });
  return m ? t('{h} h {m} min', { h, m }) : t('{h} h', { h });
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

let locale: string | undefined;
export function setFormatLocale(l: string | undefined) {
  locale = l && l !== 'system' ? l : undefined;
}
export function getFormatLocale() {
  return locale;
}

export function formatDate(key: DateKey, opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }): string {
  return new Intl.DateTimeFormat(locale, opts).format(parseDateKey(key));
}

export function formatTime(t?: string): string {
  const m = timeToMinutes(t);
  if (m === null) return '';
  const d = new Date(2000, 0, 1, Math.floor(m / 60), m % 60);
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(d);
}

export function formatDateTime(ms: number): string {
  return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
}

export function relativeDay(key: DateKey, today: DateKey = todayKey()): string {
  const d = diffDays(key, today);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d === -1) return 'Yesterday';
  return formatDate(key);
}
