import { useMemo, useState } from 'react';
import { t } from '@/i18n';
import { Link } from 'react-router-dom';
import type { Activity } from '@/domain/types';
import { EXERCISES } from '@/domain/catalog/exercises';
import { Badge, Button, EmptyState, PageHeader, PageSkeleton, cx } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { ActivityForm } from '@/components/activity/ActivityForm';
import { buildTimeline, KIND_META, type EventKind, type TimelineEvent } from '@/components/history/timeline';
import { useData, useToday } from '@/hooks/useData';
import { addDays, formatDate, formatTime, relativeDay, type DateKey } from '@/lib/date';

const PAGE = 60;
const PRESETS: { id: string; label: string; days?: number }[] = [
  { id: '7', label: '7 days', days: 7 },
  { id: '30', label: '30 days', days: 30 },
  { id: '90', label: '90 days', days: 90 },
  { id: 'all', label: 'All time' },
];

export default function History() {
  const today = useToday();
  const sources = useData(async (r) => {
    const [activities, workouts, wellness, unlocks, ledger, purchases, challenges, custom] = await Promise.all([
      r.activities.list(), r.workouts.list(), r.wellness.list(), r.achievements.list(), r.rewards.ledger(),
      r.rewards.purchases(), r.challenges.list(), r.exercises.list(),
    ]);
    return { activities, workouts, wellness, unlocks, ledger, purchases, challenges, exercises: [...EXERCISES, ...custom] };
  });

  const [query, setQuery] = useState('');
  const [kinds, setKinds] = useState<EventKind[]>([]);
  const [preset, setPreset] = useState('all');
  const [from, setFrom] = useState<DateKey | ''>('');
  const [to, setTo] = useState<DateKey | ''>('');
  const [limit, setLimit] = useState(PAGE);
  const [editing, setEditing] = useState<{ activity: Activity; date: DateKey } | null>(null);

  const events = useMemo(() => (sources ? buildTimeline(sources) : []), [sources]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events
      .filter((e) => (!kinds.length || kinds.includes(e.kind))
        && (!from || e.date >= from) && (!to || e.date <= to)
        && (!q || `${e.title} ${e.detail} ${e.badge ?? ''}`.toLowerCase().includes(q)))
      .sort((a, b) => (a.date === b.date ? b.at - a.at : b.date.localeCompare(a.date)));
  }, [events, kinds, from, to, query]);

  const counts = useMemo(() => {
    const c: Partial<Record<EventKind, number>> = {};
    for (const e of events) c[e.kind] = (c[e.kind] ?? 0) + 1;
    return c;
  }, [events]);

  const groups = useMemo(() => {
    const g: { date: DateKey; items: TimelineEvent[] }[] = [];
    for (const e of filtered.slice(0, limit)) {
      const last = g[g.length - 1];
      if (last?.date === e.date) last.items.push(e);
      else g.push({ date: e.date, items: [e] });
    }
    return g;
  }, [filtered, limit]);

  function applyPreset(id: string) {
    setPreset(id);
    setLimit(PAGE);
    const p = PRESETS.find((x) => x.id === id);
    if (!p?.days) { setFrom(''); setTo(''); return; }
    setFrom(addDays(today, -(p.days - 1)));
    setTo(today);
  }

  if (!sources) return <PageSkeleton />;

  const filtering = !!query.trim() || kinds.length > 0 || !!from || !!to;

  return (
    <div>
      <PageHeader
        eyebrow={t('Your story so far')}
        title={t('Activity History')}
        subtitle={t("Everything you've logged, unlocked and earned, newest first.")}
      />

      <div className="card card-pad mb-5 space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="relative flex-1">
            <label htmlFor="history-search" className="label">{t('Search')}</label>
            <Icon name="Search" className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 text-subtle" />
            <input
              id="history-search" type="search" className="input pl-9" placeholder={t('Search activities, notes, achievements…')}
              value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }}
            />
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="history-from" className="label">{t('From')}</label>
              <input id="history-from" type="date" className="input w-auto" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPreset('custom'); setLimit(PAGE); }} />
            </div>
            <div>
              <label htmlFor="history-to" className="label">{t('To')}</label>
              <input id="history-to" type="date" className="input w-auto" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPreset('custom'); setLimit(PAGE); }} />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('Date range presets')}>
          {PRESETS.map((p) => (
            <button key={p.id} type="button" aria-pressed={preset === p.id} onClick={() => applyPreset(p.id)} className={cx('chip', preset === p.id && 'chip-on')}>{t(p.label)}</button>
          ))}
          {preset === 'custom' && <span className="chip chip-on" aria-current="true">{t('Custom range')}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('Filter by type')}>
          {(Object.keys(KIND_META) as EventKind[]).map((k) => {
            const on = kinds.includes(k);
            const m = KIND_META[k];
            return (
              <button key={k} type="button" aria-pressed={on} onClick={() => { setKinds(on ? kinds.filter((x) => x !== k) : [...kinds, k]); setLimit(PAGE); }} className={cx('chip', on && 'chip-on')}>
                <Icon name={m.icon} className="h-3.5 w-3.5" style={on ? undefined : { color: m.color }} />
                {t(m.label)}
                <span className="num text-[10px] text-subtle">{counts[k] ?? 0}</span>
              </button>
            );
          })}
          {filtering && (
            <Button size="sm" variant="ghost" icon="RotateCcw" onClick={() => { setQuery(''); setKinds([]); applyPreset('all'); }}>{t('Reset')}</Button>
          )}
        </div>
      </div>

      {!events.length ? (
        <div className="card">
          <EmptyState
            icon="History" title={t('Your timeline starts here')}
            body={t('Log an activity, finish a workout or check in, and it will show up in your history.')}
            action={<Link to="/calendar"><Button variant="primary" icon="CalendarPlus">{t('Open the calendar')}</Button></Link>}
          />
        </div>
      ) : !filtered.length ? (
        <div className="card">
          <EmptyState icon="Search" title={t('No matches')} body={t('Try a different search, type or date range.')} action={<Button variant="secondary" onClick={() => { setQuery(''); setKinds([]); applyPreset('all'); }}>{t('Clear filters')}</Button>} />
        </div>
      ) : (
        <>
          <p className="mb-3 text-xs text-subtle" aria-live="polite">{filtered.length === 1 ? t('1 event') : t('{n} events', { n: filtered.length.toLocaleString() })}</p>
          <ol className="space-y-6">
            {groups.map((g) => (
              <li key={g.date}>
                <h2 className="sticky top-14 z-10 -mx-1 mb-2 flex items-baseline gap-2 bg-bg/90 px-1 py-1.5 backdrop-blur">
                  <span className="text-sm font-bold">{t(relativeDay(g.date, today))}</span>
                  <span className="text-xs font-normal text-subtle">{formatDate(g.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span>
                </h2>
                <ol className="relative space-y-2 border-l-2 border-border pl-5">
                  {g.items.map((e) => <EventRow key={e.id} e={e} onEdit={(activity, date) => setEditing({ activity, date })} />)}
                </ol>
              </li>
            ))}
          </ol>
          {filtered.length > limit && (
            <div className="mt-6 flex justify-center">
              <Button variant="secondary" icon="ChevronRight" onClick={() => setLimit((l) => l + PAGE)}>{t('Load more ({n} left)', { n: filtered.length - limit })}</Button>
            </div>
          )}
        </>
      )}

      <p className="mt-8 flex items-center gap-2 text-xs text-subtle">
        <Icon name="Users" className="h-3.5 w-3.5" />
        {t('This private timeline is the foundation for the family feed coming in FoundyFit 2.0. Nothing here is shared.')}
      </p>

      <ActivityForm open={!!editing} onClose={() => setEditing(null)} activity={editing?.activity} occurrenceDate={editing?.date} />
    </div>
  );
}

function EventRow({ e, onEdit }: { e: TimelineEvent; onEdit: (a: Activity, d: DateKey) => void }) {
  const time = new Date(e.at);
  const hhmm = `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`;
  return (
    <li className="relative">
      <span className="absolute -left-[31px] top-3 grid h-5 w-5 place-items-center rounded-full border-2 border-bg" style={{ background: e.color }} aria-hidden>
        <span className="h-1.5 w-1.5 rounded-full bg-white" />
      </span>
      <div className="card flex items-start gap-3 p-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: `${e.color}22`, color: e.color }}>
          <Icon name={e.icon} className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold">{e.title}</p>
            {e.badge && <Badge color={e.color}>{e.badge}</Badge>}
          </div>
          <p className="mt-0.5 break-words text-xs text-muted">{e.detail}</p>
          <p className="mt-1 text-[11px] text-subtle">{t(KIND_META[e.kind].one)} · {formatTime(hhmm)}</p>
        </div>
        {e.action?.type === 'editActivity' && (
          <Button size="sm" variant="ghost" icon="Pencil" onClick={() => e.action?.type === 'editActivity' && onEdit(e.action.activity, e.action.date)} aria-label={t('Edit {name}', { name: e.title })}>{t('Edit')}</Button>
        )}
        {e.action?.type === 'link' && (
          <Link to={e.action.to} className="shrink-0 rounded-lg px-2 py-1.5 text-xs font-semibold text-brand hover:bg-sunken" aria-label={`${t(e.action.label)}: ${e.title}`}>
            {e.action.label.startsWith('Edit') ? t('Edit') : t('View')}
          </Link>
        )}
      </div>
    </li>
  );
}
