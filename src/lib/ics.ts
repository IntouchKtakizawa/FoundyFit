// iCalendar (.ics) export. Lets people put planned activities into the phone or
// desktop calendar they already use; that calendar then delivers reminders
// even while FoundyFit is closed (1.0 has no push server).
import type { Activity, Recurrence } from '@/domain/types';
import { addDays, type DateKey } from './date';

const pad = (n: number) => String(n).padStart(2, '0');
const WD = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Folds lines longer than 75 octets as RFC 5545 requires. */
export function foldLine(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let cur = '';
  let curLen = 0;
  for (const ch of line) {
    const len = new TextEncoder().encode(ch).length;
    if (curLen + len > (out.length ? 74 : 75)) { out.push(cur); cur = ''; curLen = 0; }
    cur += ch;
    curLen += len;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const dateVal = (k: DateKey) => k.replace(/-/g, '');
const dateTimeVal = (k: DateKey, time: string) => `${dateVal(k)}T${time.replace(':', '')}00`;

function stampUtc(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

export function rrule(r: Recurrence): string {
  const parts = [`FREQ=${r.freq.toUpperCase()}`, `INTERVAL=${Math.max(1, r.interval || 1)}`];
  if (r.freq === 'weekly' && r.byWeekday?.length) parts.push(`BYDAY=${[...new Set(r.byWeekday)].sort().map((d) => WD[d]).join(',')}`);
  // UNTIL is inclusive; use the end of that local day so the last occurrence is kept.
  if (r.until) parts.push(`UNTIL=${dateVal(r.until)}T235959`);
  else if (r.count) parts.push(`COUNT=${r.count}`);
  return `RRULE:${parts.join(';')}`;
}

export interface IcsOptions {
  leadMinutes: number;
  today: DateKey;
  calendarName?: string;
  now?: number;
  label?: (a: Activity) => string; // translated category/description text
}

/**
 * Exports upcoming one-off activities (today onwards, not yet completed) and
 * every recurring series. Timed events get an alarm `leadMinutes` before the
 * start; all-day events get an alarm at 9:00 on the day.
 */
export function activitiesToIcs(activities: Activity[], opts: IcsOptions): { ics: string; count: number } {
  const now = opts.now ?? Date.now();
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DevFoundy//FoundyFit 1.1//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(opts.calendarName ?? 'FoundyFit')}`,
  ];
  let count = 0;
  for (const a of activities) {
    const recurring = !!a.recurrence;
    if (!recurring && (a.date < opts.today || a.completedOn.includes(a.date))) continue;
    if (recurring && a.recurrence?.until && a.recurrence.until < opts.today) continue;
    count++;
    lines.push('BEGIN:VEVENT', `UID:${a.id}@foundyfit`, `DTSTAMP:${stampUtc(now)}`, `SUMMARY:${escapeText(a.name)}`);
    if (a.startTime) {
      // Floating local time: the event happens at this wall-clock time wherever the device is.
      lines.push(`DTSTART:${dateTimeVal(a.date, a.startTime)}`, `DURATION:PT${Math.max(5, a.durationMin || 30)}M`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${dateVal(a.date)}`, `DTEND;VALUE=DATE:${dateVal(addDays(a.date, 1))}`);
    }
    if (a.recurrence) {
      lines.push(rrule(a.recurrence));
      const ex = a.skippedOn ?? [];
      if (ex.length) lines.push(a.startTime ? `EXDATE:${ex.map((d) => dateTimeVal(d, a.startTime!)).join(',')}` : `EXDATE;VALUE=DATE:${ex.map(dateVal).join(',')}`);
    }
    const desc = [opts.label?.(a), a.notes].filter(Boolean).join('\n');
    if (desc) lines.push(`DESCRIPTION:${escapeText(desc)}`);
    lines.push('CATEGORIES:FoundyFit');
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(a.name)}`,
      a.startTime ? `TRIGGER:-PT${Math.max(0, Math.round(opts.leadMinutes))}M` : 'TRIGGER;RELATED=START:PT9H', 'END:VALARM');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return { ics: lines.map(foldLine).join('\r\n') + '\r\n', count };
}
