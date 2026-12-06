import { useMemo } from 'react';
import { t } from '@/i18n';
import { addDays, eachDay, formatDate, startOfWeek, weekday, type DateKey } from '@/lib/date';
import { cx } from '@/components/ui/primitives';

/**
 * GitHub-style calendar heatmap. `values` maps date keys to a number; cells
 * are shaded in 5 steps relative to `max` (or the largest value present).
 */
export function Heatmap({ from, to, values, max, color = 'rgb(var(--brand))', weekStartsOn = 1, label, format = (v) => String(v), onSelect, selected }: {
  from: DateKey; to: DateKey; values: Record<DateKey, number>; max?: number; color?: string; weekStartsOn?: 0 | 1; label: string;
  format?: (v: number) => string; onSelect?: (d: DateKey) => void; selected?: DateKey;
}) {
  const { weeks, top } = useMemo(() => {
    const start = startOfWeek(from, weekStartsOn);
    const days = eachDay(start, to);
    const weeks: DateKey[][] = [];
    days.forEach((d, i) => { if (i % 7 === 0) weeks.push([]); weeks[weeks.length - 1].push(d); });
    const top = max ?? Math.max(1, ...Object.values(values));
    return { weeks, top };
  }, [from, to, values, max, weekStartsOn]);
  const level = (v: number) => (v <= 0 ? 0 : Math.min(4, Math.ceil((v / top) * 4)));
  const dayLabels = weekStartsOn === 1 ? ['Mon', '', 'Wed', '', 'Fri', '', ''] : ['', 'Mon', '', 'Wed', '', 'Fri', ''];
  return (
    <div className="overflow-x-auto scrollbar-none" role="group" aria-label={label}>
      <div className="inline-flex gap-[3px]">
        <div className="mr-1 flex flex-col gap-[3px] pt-[14px] text-[9px] text-subtle">
          {dayLabels.map((l, i) => <span key={i} className="h-3 leading-3">{l}</span>)}
        </div>
        {weeks.map((w, wi) => (
          <div key={wi} className="flex flex-col gap-[3px]">
            <span className="h-[11px] text-[9px] leading-[11px] text-subtle">{w[0].slice(8) <= '07' ? formatDate(w[0], { month: 'short' }) : ''}</span>
            {w.map((d) => {
              const v = values[d] ?? 0;
              const out = d < from || d > to;
              const l = level(v);
              return (
                <button
                  key={d} type="button" disabled={out || !onSelect} onClick={() => onSelect?.(d)}
                  title={`${formatDate(d, { weekday: 'short', month: 'short', day: 'numeric' })}: ${format(v)}`}
                  aria-label={`${formatDate(d, { weekday: 'long', month: 'long', day: 'numeric' })}: ${format(v)}`}
                  className={cx('h-3 w-3 rounded-[3px] transition', out && 'invisible', selected === d && 'ring-2 ring-fg ring-offset-1 ring-offset-surface', onSelect && !out && 'hover:ring-1 hover:ring-fg/50')}
                  style={{ background: l === 0 ? 'rgb(var(--sunken))' : color, opacity: l === 0 ? 1 : 0.25 + l * 0.1875 }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1 text-[10px] text-subtle">
        {t('Less')}
        {[0, 1, 2, 3, 4].map((l) => <span key={l} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: l === 0 ? 'rgb(var(--sunken))' : color, opacity: l === 0 ? 1 : 0.25 + l * 0.1875 }} />)}
        {t('More')}
      </div>
    </div>
  );
}

export const weekdayOf = weekday;
export const addDay = addDays;
