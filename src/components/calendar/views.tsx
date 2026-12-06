import { useMemo } from 'react';
import { t } from '@/i18n';
import type { Occurrence } from '@/domain/types';
import { categoryMeta } from '@/domain/catalog/activities';
import { Icon } from '@/components/ui/Icon';
import { cx, EmptyState } from '@/components/ui/primitives';
import { CompleteCheck, OccurrenceRow, occColor } from './OccurrenceRow';
import { addDays, eachDay, formatDate, formatTime, relativeDay, timeToMinutes, type DateKey } from '@/lib/date';
import type { Units } from '@/lib/units';

export function groupByDate(list: Occurrence[]): Map<DateKey, Occurrence[]> {
  const m = new Map<DateKey, Occurrence[]>();
  for (const o of list) {
    if (!m.has(o.date)) m.set(o.date, []);
    m.get(o.date)!.push(o);
  }
  return m;
}

const weekdayLabels = (start: DateKey) =>
  Array.from({ length: 7 }, (_, i) => formatDate(addDays(start, i), { weekday: 'short' }));

// ---------------------------------------------------------------- Month
export function MonthView({ gridStart, gridEnd, month, byDate, selected, today, onSelect, onEdit }: {
  gridStart: DateKey; gridEnd: DateKey; month: string; byDate: Map<DateKey, Occurrence[]>; selected: DateKey; today: DateKey;
  weekStartsOn: 0 | 1; onSelect: (d: DateKey) => void; onEdit: (o: Occurrence) => void;
}) {
  const days = useMemo(() => eachDay(gridStart, gridEnd), [gridStart, gridEnd]);
  const labels = weekdayLabels(gridStart);

  function onKey(e: React.KeyboardEvent, d: DateKey) {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key as 'ArrowLeft'];
    if (delta) {
      e.preventDefault();
      const next = addDays(d, delta);
      onSelect(next);
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus());
    }
  }

  return (
    <div className="card overflow-hidden" role="grid" aria-label={t('Calendar for {month}', { month: formatDate(month + '-01', { month: 'long', year: 'numeric' }) })}>
      <div className="grid grid-cols-7 border-b border-border bg-sunken/50" role="row">
        {labels.map((l, i) => <div key={i} role="columnheader" className="py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-subtle">{l}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const occ = byDate.get(d) ?? [];
          const inMonth = d.startsWith(month);
          const isSel = d === selected;
          const isToday = d === today;
          const done = occ.filter((o) => o.completed).length;
          return (
            <div
              key={d} data-day={d} role="gridcell" tabIndex={isSel ? 0 : -1} aria-selected={isSel}
              aria-label={!occ.length ? formatDate(d, { weekday: 'long', month: 'long', day: 'numeric' }) : t(occ.length === 1 ? '{date}, 1 activity, {done} done' : '{date}, {n} activities, {done} done', { date: formatDate(d, { weekday: 'long', month: 'long', day: 'numeric' }), n: occ.length, done })}
              onClick={() => onSelect(d)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(d); } else onKey(e, d); }}
              className={cx('relative min-h-[64px] cursor-pointer border-border p-1 text-left outline-none transition sm:min-h-[104px] sm:p-1.5',
                i % 7 !== 6 && 'border-r', i < days.length - 7 && 'border-b',
                inMonth ? 'bg-surface hover:bg-sunken/60' : 'bg-bg/60 text-subtle hover:bg-sunken/40',
                isSel && 'ring-2 ring-inset ring-brand', 'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand')}
            >
              <span className={cx('num grid h-6 w-6 place-items-center rounded-full text-xs font-semibold', isToday ? 'bg-brand text-white' : !inMonth && 'opacity-60')}>{Number(d.slice(8))}</span>
              {/* Mobile: dots only */}
              <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden" aria-hidden>
                {occ.slice(0, 4).map((o) => (
                  <span key={o.key} className="h-1.5 w-1.5 rounded-full" style={{ background: occColor(o), opacity: o.completed ? 1 : 0.45, boxShadow: o.completed ? undefined : `inset 0 0 0 1px ${occColor(o)}` }} />
                ))}
                {occ.length > 4 && <span className="text-[9px] leading-none text-subtle">+</span>}
              </div>
              {/* Larger screens: pills */}
              <div className={cx('mt-1 hidden space-y-0.5 sm:block', !inMonth && 'opacity-60')}>
                {occ.slice(0, 3).map((o) => {
                  const c = occColor(o);
                  return (
                    <button
                      key={o.key} type="button" tabIndex={-1} onClick={(e) => { e.stopPropagation(); onEdit(o); }}
                      className="flex w-full items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium"
                      style={o.completed ? { background: c, color: '#fff' } : { background: `${c}1f`, color: c }}
                      aria-label={t('Edit {name}', { name: o.activity.name })}
                    >
                      {o.completed ? <Icon name="Check" className="h-3 w-3 shrink-0" strokeWidth={3} /> : <Icon name={categoryMeta(o.activity.category).icon} className="h-3 w-3 shrink-0" />}
                      <span className="truncate">{o.activity.name}</span>
                      {o.activity.recurrence && <Icon name="Repeat" className="ml-auto h-2.5 w-2.5 shrink-0 opacity-70" />}
                    </button>
                  );
                })}
                {occ.length > 3 && <p className="px-1.5 text-[10px] font-semibold text-subtle">{t('+{n} more', { n: occ.length - 3 })}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Week
export function WeekView({ start, byDate, selected, today, onSelect, onEdit }: {
  start: DateKey; byDate: Map<DateKey, Occurrence[]>; selected: DateKey; today: DateKey; onSelect: (d: DateKey) => void; onEdit: (o: Occurrence) => void;
}) {
  const days = eachDay(start, addDays(start, 6));
  return (
    <div className="grid gap-2 md:grid-cols-7">
      {days.map((d) => {
        const occ = byDate.get(d) ?? [];
        const isSel = d === selected;
        return (
          <section key={d} className={cx('card flex min-h-[120px] flex-col p-2 md:min-h-[320px]', isSel && 'ring-2 ring-brand')} aria-label={formatDate(d, { weekday: 'long', month: 'long', day: 'numeric' })}>
            <button type="button" onClick={() => onSelect(d)} className="mb-2 flex items-center justify-between rounded-lg px-1 py-0.5 text-left hover:bg-sunken md:flex-col md:items-start" aria-pressed={isSel}>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-subtle">{formatDate(d, { weekday: 'short' })}</span>
              <span className={cx('num grid h-7 min-w-7 place-items-center rounded-full px-1 text-sm font-bold', d === today && 'bg-brand text-white')}>{Number(d.slice(8))}</span>
            </button>
            <div className="flex-1 space-y-1.5">
              {occ.map((o) => {
                const c = occColor(o);
                return (
                  <div key={o.key} className="flex items-start gap-1.5 rounded-lg border-l-[3px] bg-sunken/60 p-1.5" style={{ borderColor: c }}>
                    <CompleteCheck occ={o} today={today} size="sm" />
                    <button type="button" onClick={() => onEdit(o)} className="min-w-0 flex-1 text-left" aria-label={t('Edit {name}', { name: o.activity.name })}>
                      <span className={cx('flex items-center gap-1 text-xs font-semibold leading-tight', o.completed && 'text-muted line-through decoration-1')}>
                        <span className="truncate">{o.activity.name}</span>
                        {o.activity.recurrence && <Icon name="Repeat" className="h-3 w-3 shrink-0 text-subtle" />}
                      </span>
                      <span className="block text-[10px] text-subtle">{o.activity.startTime ? formatTime(o.activity.startTime) : t('Anytime')}{o.activity.durationMin ? ` · ${t('{n} min', { n: o.activity.durationMin })}` : ''}</span>
                    </button>
                  </div>
                );
              })}
              {!occ.length && <p className="px-1 text-[11px] text-subtle">—</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- Day
export function DayView({ date, occurrences, today, units, onEdit }: { date: DateKey; occurrences: Occurrence[]; today: DateKey; units: Units; onEdit: (o: Occurrence) => void }) {
  const untimed = occurrences.filter((o) => timeToMinutes(o.activity.startTime) === null);
  const timed = occurrences.filter((o) => timeToMinutes(o.activity.startTime) !== null);
  const hours = timed.map((o) => Math.floor(timeToMinutes(o.activity.startTime)! / 60));
  const first = Math.min(6, ...hours);
  const last = Math.max(21, ...hours);
  const range = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  return (
    <div className="card card-pad">
      <h2 className="mb-3 text-base font-bold">{t(relativeDay(date, today))} · {formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
      {untimed.length > 0 && (
        <div className="mb-4">
          <p className="eyebrow mb-2">{t('Anytime')}</p>
          <div className="space-y-2">{untimed.map((o) => <OccurrenceRow key={o.key} occ={o} today={today} units={units} onEdit={onEdit} />)}</div>
        </div>
      )}
      <ol className="relative">
        {range.map((h) => {
          const at = timed.filter((o) => Math.floor(timeToMinutes(o.activity.startTime)! / 60) === h);
          return (
            <li key={h} className="flex gap-3 border-t border-border/70 py-1.5">
              <span className="num w-12 shrink-0 pt-1 text-right text-[11px] text-subtle">{formatTime(`${String(h).padStart(2, '0')}:00`)}</span>
              <div className="min-h-[28px] flex-1 space-y-1.5">{at.map((o) => <OccurrenceRow key={o.key} occ={o} today={today} units={units} onEdit={onEdit} />)}</div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ---------------------------------------------------------------- Agenda
export function AgendaView({ byDate, from, to, today, units, onEdit, onSelect }: {
  byDate: Map<DateKey, Occurrence[]>; from: DateKey; to: DateKey; today: DateKey; units: Units; onEdit: (o: Occurrence) => void; onSelect: (d: DateKey) => void;
}) {
  const dates = [...byDate.keys()].filter((d) => d >= from && d <= to).sort();
  if (!dates.length) {
    return <div className="card"><EmptyState icon="CalendarRange" title={t('Nothing in this stretch')} body={t('Plan something fun, or enjoy the open schedule.')} /></div>;
  }
  return (
    <div className="space-y-4">
      {dates.map((d) => (
        <section key={d} aria-label={formatDate(d, { weekday: 'long', month: 'long', day: 'numeric' })}>
          <button type="button" onClick={() => onSelect(d)} className={cx('mb-2 flex items-baseline gap-2 text-left', d === today && 'text-brand')}>
            <span className="text-sm font-bold">{t(relativeDay(d, today))}</span>
            <span className="text-xs text-subtle">{formatDate(d, { weekday: 'long', month: 'short', day: 'numeric' })}</span>
          </button>
          <div className="space-y-2">{byDate.get(d)!.map((o) => <OccurrenceRow key={o.key} occ={o} today={today} units={units} onEdit={onEdit} />)}</div>
        </section>
      ))}
    </div>
  );
}
