import type { ActivityCategory, Occurrence } from '@/domain/types';
import { t } from '@/i18n';
import { categoryMeta } from '@/domain/catalog/activities';
import { completeOccurrence, uncompleteOccurrence } from '@/services/actions';
import { Icon } from '@/components/ui/Icon';
import { cx } from '@/components/ui/primitives';
import { formatDuration, formatTime, type DateKey } from '@/lib/date';
import { distanceUnit, displayDistance, type Units } from '@/lib/units';

export const occColor = (o: Occurrence) => o.activity.color ?? categoryMeta(o.activity.category).color;

export type StatusFilter = 'all' | 'planned' | 'completed';

export function applyFilters(list: Occurrence[], cats: ActivityCategory[], status: StatusFilter): Occurrence[] {
  return list.filter((o) => (!cats.length || cats.includes(o.activity.category)) && (status === 'all' || (status === 'completed' ? o.completed : !o.completed)));
}

/** Accessible completion checkbox. Future occurrences can't be completed yet. */
export function CompleteCheck({ occ, today, size = 'md' }: { occ: Occurrence; today: DateKey; size?: 'sm' | 'md' }) {
  const future = occ.date > today;
  const color = occColor(occ);
  return (
    <button
      type="button" role="checkbox" aria-checked={occ.completed} disabled={future}
      aria-label={future ? t('{name} is planned for later', { name: occ.activity.name }) : occ.completed ? t('Mark {name} as not done', { name: occ.activity.name }) : t('Mark {name} as done', { name: occ.activity.name })}
      title={future ? t('You can complete this on the day') : undefined}
      onClick={(e) => { e.stopPropagation(); if (occ.completed) uncompleteOccurrence(occ.activity.id, occ.date); else completeOccurrence(occ.activity.id, occ.date); }}
      className={cx('grid shrink-0 place-items-center rounded-full border-2 transition active:scale-90 disabled:cursor-not-allowed disabled:opacity-40',
        size === 'sm' ? 'h-5 w-5' : 'h-7 w-7 coarse:h-8 coarse:w-8')}
      style={occ.completed ? { background: color, borderColor: color, color: '#fff' } : { borderColor: color }}
    >
      {occ.completed && <Icon name="Check" className={size === 'sm' ? 'h-3 w-3' : 'h-4 w-4'} strokeWidth={3} />}
    </button>
  );
}

export function OccurrenceRow({ occ, today, units, onEdit, showDate }: { occ: Occurrence; today: DateKey; units: Units; onEdit: (o: Occurrence) => void; showDate?: string }) {
  const a = occ.activity;
  const meta = categoryMeta(a.category);
  const color = occColor(occ);
  const dist = displayDistance(a.distanceKm, units);
  return (
    <div className={cx('group flex items-center gap-3 rounded-xl border border-border bg-surface p-2.5 transition hover:border-fg/20', occ.completed && 'bg-sunken/60')}>
      <CompleteCheck occ={occ} today={today} />
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg" style={{ background: `${color}22`, color }}><Icon name={meta.icon} className="h-4 w-4" /></span>
      <button type="button" onClick={() => onEdit(occ)} className="min-w-0 flex-1 text-left" aria-label={t('Edit {name}', { name: a.name })}>
        <span className={cx('flex items-center gap-1.5 truncate text-sm font-semibold', occ.completed && 'text-muted')}>
          <span className="truncate">{a.name}</span>
          {a.recurrence && <Icon name="Repeat" className="h-3.5 w-3.5 shrink-0 text-subtle" aria-label={t('Repeats')} />}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-subtle">
          {showDate && <span>{showDate}</span>}
          {a.startTime && <span className="inline-flex items-center gap-1"><Icon name="Clock" className="h-3 w-3" />{formatTime(a.startTime)}</span>}
          {a.durationMin > 0 && <span>{formatDuration(a.durationMin)}</span>}
          {dist ? <span>{dist} {distanceUnit(units)}</span> : null}
          <span>{t(meta.label)}</span>
          {occ.completed && <span className="font-semibold text-go-ink">{t('Done')}</span>}
        </span>
      </button>
      <button type="button" onClick={() => onEdit(occ)} className="rounded-lg p-2 text-subtle opacity-70 transition hover:bg-sunken hover:text-fg group-hover:opacity-100" aria-label={t('Edit {name}', { name: a.name })}>
        <Icon name="Pencil" className="h-4 w-4" />
      </button>
    </div>
  );
}
