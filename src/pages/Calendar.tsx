import { useMemo, useState } from 'react';
import { t } from '@/i18n';
import { useSearchParams } from 'react-router-dom';
import { CalendarExportButton } from '@/components/integrations/CalendarExport';
import type { ActivityCategory, Occurrence } from '@/domain/types';
import { CATEGORIES } from '@/domain/catalog/activities';
import { expandOccurrences } from '@/domain/recurrence';
import { Button, PageHeader, PageSkeleton, cx } from '@/components/ui/primitives';
import { Segmented } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { ActivityForm } from '@/components/activity/ActivityForm';
import { DayPanel } from '@/components/calendar/DayPanel';
import { AgendaView, DayView, MonthView, WeekView, groupByDate } from '@/components/calendar/views';
import { applyFilters, type StatusFilter } from '@/components/calendar/OccurrenceRow';
import { useActivities, useSettings, useToday, useWellness } from '@/hooks/useData';
import { useUi } from '@/store/ui';
import {
  addDays, addMonths, endOfMonth, endOfWeek, formatDate, isDateKey, monthKey, startOfMonth, startOfWeek, type DateKey,
} from '@/lib/date';

type View = 'month' | 'week' | 'day' | 'agenda';

export default function CalendarPage() {
  const activities = useActivities();
  const wellness = useWellness();
  const settings = useSettings();
  const today = useToday();
  const ws = settings.weekStartsOn;

  const [view, setView] = useState<View>('month');
  const [params] = useSearchParams();
  const [cursor, setCursor] = useState<DateKey>(() => (isDateKey(params.get('date')) ? (params.get('date') as DateKey) : today));
  const [cats, setCats] = useState<ActivityCategory[]>([]);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [showPast, setShowPast] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [editing, setEditing] = useState<Occurrence | null>(null);

  // Visible window for the current view (plus the selected day for the panel).
  const win = useMemo(() => {
    if (view === 'month') return { from: startOfWeek(startOfMonth(cursor), ws), to: endOfWeek(endOfMonth(cursor), ws) };
    if (view === 'week') return { from: startOfWeek(cursor, ws), to: endOfWeek(cursor, ws) };
    if (view === 'day') return { from: cursor, to: cursor };
    return { from: showPast ? addDays(cursor, -30) : cursor, to: addDays(cursor, 29) };
  }, [view, cursor, ws, showPast]);

  const all = useMemo(() => {
    if (!activities) return [];
    const from = win.from < cursor ? win.from : cursor;
    const to = win.to > cursor ? win.to : cursor;
    return expandOccurrences(activities, from, to);
  }, [activities, win, cursor]);

  const filtered = useMemo(() => applyFilters(all, cats, status), [all, cats, status]);
  const byDate = useMemo(() => groupByDate(filtered), [filtered]);
  const wellnessByDate = useMemo(() => new Map((wellness ?? []).map((w) => [w.date, w])), [wellness]);
  const filtering = cats.length > 0 || status !== 'all';

  function shift(dir: -1 | 1) {
    setCursor((c) => (view === 'month' ? addMonths(c, dir) : view === 'week' ? addDays(c, 7 * dir) : view === 'day' ? addDays(c, dir) : addDays(c, 30 * dir)));
  }

  const title = view === 'month'
    ? formatDate(cursor, { month: 'long', year: 'numeric' })
    : view === 'week'
      ? `${formatDate(win.from, { month: 'short', day: 'numeric' })} – ${formatDate(win.to, { month: 'short', day: 'numeric', year: 'numeric' })}`
      : view === 'day'
        ? formatDate(cursor, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
        : `${formatDate(cursor, { month: 'short', day: 'numeric' })} – ${formatDate(addDays(cursor, 29), { month: 'short', day: 'numeric' })}`;

  const prevLabel = { month: t('Previous month'), week: t('Previous week'), day: t('Previous day'), agenda: t('Previous 30 days') }[view];
  const nextLabel = { month: t('Next month'), week: t('Next week'), day: t('Next day'), agenda: t('Next 30 days') }[view];

  if (!activities) return <PageSkeleton />;

  const panel = (
    <DayPanel
      date={cursor} today={today} occurrences={byDate.get(cursor) ?? []} wellness={wellnessByDate.get(cursor)}
      units={settings.units} onEdit={setEditing} filtered={filtering}
    />
  );

  return (
    <div>
      <PageHeader
        eyebrow={t('Plan & log')}
        title={t('Calendar')}
        subtitle={t('Plan sessions, repeat routines and tick things off as you go.')}
        actions={<><CalendarExportButton size="md" /><Button variant="primary" icon="Plus" onClick={() => useUi.getState().openQuickLog({ date: cursor })}>{t('New activity')}</Button></>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button size="icon" variant="secondary" icon="ChevronLeft" onClick={() => shift(-1)} aria-label={prevLabel} />
          <Button size="icon" variant="secondary" icon="ChevronRight" onClick={() => shift(1)} aria-label={nextLabel} />
          <Button variant="secondary" onClick={() => setCursor(today)} disabled={cursor === today && (view !== 'month' || monthKey(cursor) === monthKey(today))}>{t('Today')}</Button>
        </div>
        <h2 className="min-w-0 flex-1 truncate px-1 text-lg font-bold" aria-live="polite">{title}</h2>
        <Segmented
          label={t('Calendar view')} value={view} onChange={setView}
          options={[{ value: 'month', label: t('Month') }, { value: 'week', label: t('Week') }, { value: 'day', label: t('Day') }, { value: 'agenda', label: t('Agenda') }]}
        />
        <Button variant={filtering ? 'soft' : 'secondary'} icon="Filter" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
          {t('Filter')}{filtering ? ` (${cats.length + (status !== 'all' ? 1 : 0)})` : ''}
        </Button>
      </div>

      {showFilters && (
        <div className="card card-pad mb-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="label mb-0">{t('Status')}</span>
            <Segmented size="sm" label={t('Status filter')} value={status} onChange={setStatus} options={[{ value: 'all', label: t('All') }, { value: 'planned', label: t('Planned') }, { value: 'completed', label: t('Completed') }]} />
            {filtering && <Button size="sm" variant="ghost" icon="RotateCcw" onClick={() => { setCats([]); setStatus('all'); }}>{t('Clear filters')}</Button>}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('Filter by activity type')}>
            {CATEGORIES.map((c) => {
              const on = cats.includes(c.id);
              return (
                <button key={c.id} type="button" aria-pressed={on} onClick={() => setCats(on ? cats.filter((x) => x !== c.id) : [...cats, c.id])} className={cx('chip', on && 'chip-on')}>
                  <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />{t(c.label)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          {view === 'month' && (
            <MonthView gridStart={win.from} gridEnd={win.to} month={monthKey(cursor)} byDate={byDate} selected={cursor} today={today} weekStartsOn={ws} onSelect={setCursor} onEdit={setEditing} />
          )}
          {view === 'week' && <WeekView start={win.from} byDate={byDate} selected={cursor} today={today} onSelect={setCursor} onEdit={setEditing} />}
          {view === 'day' && <DayView date={cursor} occurrences={byDate.get(cursor) ?? []} today={today} units={settings.units} onEdit={setEditing} />}
          {view === 'agenda' && (
            <div>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs text-subtle">{showPast ? t('Previous 30 days and next 30 days') : t('Next 30 days')}</p>
                <Button size="sm" variant="ghost" icon="History" onClick={() => setShowPast((v) => !v)} aria-pressed={showPast}>{showPast ? t('Hide past') : t('Show past')}</Button>
              </div>
              <AgendaView byDate={byDate} from={win.from} to={win.to} today={today} units={settings.units} onEdit={setEditing} onSelect={(d) => { setCursor(d); setView('day'); }} />
            </div>
          )}
          {view === 'month' && (
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-subtle" aria-hidden>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-brand" />{t('Completed')}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-brand" />{t('Planned')}</span>
              <span className="inline-flex items-center gap-1.5"><Icon name="Repeat" className="h-3 w-3" />{t('Repeats')}</span>
            </div>
          )}
        </div>
        <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">{panel}</aside>
      </div>

      <ActivityForm open={!!editing} onClose={() => setEditing(null)} activity={editing?.activity} occurrenceDate={editing?.date} />
    </div>
  );
}
