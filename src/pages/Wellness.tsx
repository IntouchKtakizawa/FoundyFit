import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { WellnessEntry } from '@/domain/types';
import { Button, Card, CardHeader, ConfirmDialog, EmptyState, PageHeader, PageSkeleton, cx } from '@/components/ui/primitives';
import { Segmented } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { Heatmap } from '@/components/charts/Heatmap';
import { CHART } from '@/components/charts/theme';
import { CheckinCard, FACES } from '@/components/wellness/CheckinCard';
import { deleteCheckin } from '@/services/actions';
import { useData, useSettings, useToday, useWellness } from '@/hooks/useData';
import { addDays, eachDay, endOfMonth, formatDate, isDateKey, startOfMonth, startOfWeek, type DateKey } from '@/lib/date';
import { t } from '@/i18n';

type Range = '7' | '30' | '90';
type HeatMetric = 'checkins' | 'energy' | 'mood' | 'sleep';

const avg = (vals: (number | undefined)[]) => {
  const v = vals.filter((x): x is number => typeof x === 'number' && !Number.isNaN(x));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined;
};
const fmt = (v: number | undefined, digits = 1) => (v === undefined ? '–' : (Math.round(v * 10 ** digits) / 10 ** digits).toString());

export default function Wellness() {
  const today = useToday();
  const settings = useSettings();
  const [params, setParams] = useSearchParams();
  const qd = params.get('date');
  const date: DateKey = qd && isDateKey(qd) && qd <= today ? qd : today;
  const setDate = (d: DateKey) => setParams(d === today ? {} : { date: d }, { replace: true });
  const entries = useWellness();
  const loadedForDate = useData(async (r) => ({ date, e: await r.wellness.byDate(date) }), [date]);
  const entry = loadedForDate?.date === date ? loadedForDate.e : undefined;
  const [range, setRange] = useState<Range>('30');
  const [heat, setHeat] = useState<HeatMetric>('checkins');
  const [deleting, setDeleting] = useState<WellnessEntry | null>(null);

  const byDate = useMemo(() => new Map((entries ?? []).map((e) => [e.date, e])), [entries]);
  const days = Number(range);
  const from = addDays(today, -(days - 1));
  const series = useMemo(() => eachDay(from, today).map((d) => {
    const e = byDate.get(d);
    return {
      date: formatDate(d, days <= 7 ? { weekday: 'short' } : { month: 'short', day: 'numeric' }),
      sleep: e?.sleepHours, energy: e?.energy, mood: e?.mood, quality: e?.sleepQuality, hydration: e?.hydrationGlasses ?? 0, hr: e?.restingHr,
    };
  }), [byDate, from, today, days]);

  if (!entries) return <PageSkeleton />;

  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));
  const hasHr = entries.some((e) => e.restingHr);
  const weekStart = startOfWeek(today, settings.weekStartsOn);
  const lastWeekStart = addDays(weekStart, -7);
  const inRange = (a: DateKey, b: DateKey) => entries.filter((e) => e.date >= a && e.date <= b);
  const thisWeek = inRange(weekStart, today);
  const lastWeek = inRange(lastWeekStart, addDays(weekStart, -1));
  const monthEntries = inRange(startOfMonth(today), endOfMonth(today));

  const heatFrom = addDays(today, -7 * 17 + 1);
  const heatValues: Record<DateKey, number> = {};
  for (const e of entries) {
    if (e.date < heatFrom) continue;
    const v = heat === 'checkins' ? 1 : heat === 'energy' ? e.energy : heat === 'mood' ? e.mood : e.sleepHours;
    if (v) heatValues[e.date] = v;
  }

  return (
    <div className="space-y-5">
      <PageHeader title={t('Wellness')} subtitle={t('A private space to notice sleep, energy, mood and recovery. No scores, no judgement.')} />

      <CheckinCard date={date} entry={entry} loaded={loadedForDate?.date === date} today={today} onDate={setDate} />

      {!entries.length ? (
        <Card><EmptyState icon="HeartHandshake" title={t('Your trends will grow here')} body={t('Check in a few times and you’ll see sleep, energy and mood over time. Small notes add up to useful patterns.')} /></Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{t('Trends')}</h2>
            <Segmented label={t('Range')} value={range} onChange={setRange} size="sm" options={[{ value: '7', label: t('7 days') }, { value: '30', label: t('30 days') }, { value: '90', label: t('90 days') }]} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="card-pad">
              <CardHeader title={t('Sleep, energy & mood')} icon="Moon" subtitle={t('Sleep in hours (left), energy and mood on a 1–5 scale (right)')} />
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={series} margin={{ top: 6, right: 0, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" tick={CHART.tick} tickLine={false} axisLine={false} minTickGap={16} />
                    <YAxis yAxisId="h" tick={CHART.tick} tickLine={false} axisLine={false} domain={[0, 12]} width={40} />
                    <YAxis yAxisId="s" orientation="right" tick={CHART.tick} tickLine={false} axisLine={false} domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} width={24} />
                    <Tooltip {...CHART.tooltip} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line yAxisId="h" type="monotone" dataKey="sleep" name={t('Sleep (h)')} stroke={CHART.iris} strokeWidth={2.5} dot={{ r: 2 }} connectNulls />
                    <Line yAxisId="s" type="monotone" dataKey="energy" name={t('Energy')} stroke={CHART.brand} strokeWidth={2} dot={{ r: 2 }} connectNulls />
                    <Line yAxisId="s" type="monotone" dataKey="mood" name={t('Mood')} stroke={CHART.go} strokeWidth={2} dot={{ r: 2 }} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card className="card-pad">
              <CardHeader title={t('Hydration')} icon="GlassWater" subtitle={t('Glasses of water you logged')} />
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={series} margin={{ top: 6, right: 0, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" tick={CHART.tick} tickLine={false} axisLine={false} minTickGap={16} />
                    <YAxis tick={CHART.tick} tickLine={false} axisLine={false} allowDecimals={false} width={40} />
                    <Tooltip {...CHART.tooltip} />
                    <Bar dataKey="hydration" name={t('Glasses')} fill="#0EA5E9" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="card-pad lg:col-span-2">
              <CardHeader title={t('This week vs last week')} icon="Scale" subtitle={t('Averages from your check-ins. Just information, not a grade.')} />
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Compare label={t('Sleep')} unit="h" a={avg(thisWeek.map((e) => e.sleepHours))} b={avg(lastWeek.map((e) => e.sleepHours))} />
                <Compare label={t('Sleep quality')} unit="/5" a={avg(thisWeek.map((e) => e.sleepQuality))} b={avg(lastWeek.map((e) => e.sleepQuality))} />
                <Compare label={t('Energy')} unit="/5" a={avg(thisWeek.map((e) => e.energy))} b={avg(lastWeek.map((e) => e.energy))} />
                <Compare label={t('Mood')} unit="/5" a={avg(thisWeek.map((e) => e.mood))} b={avg(lastWeek.map((e) => e.mood))} />
                <Compare label={t('Hydration')} unit={` ${t('glasses')}`} a={avg(thisWeek.map((e) => e.hydrationGlasses))} b={avg(lastWeek.map((e) => e.hydrationGlasses))} />
                <Compare label={t('Soreness')} unit="/5" a={avg(thisWeek.map((e) => e.soreness))} b={avg(lastWeek.map((e) => e.soreness))} />
              </div>
            </Card>
            <Card className="card-pad">
              <CardHeader title={formatDate(today, { month: 'long', year: 'numeric' })} icon="CalendarDays" subtitle={t('Monthly summary')} />
              <dl className="grid grid-cols-2 gap-2">
                <Mini label={t('Check-ins')} value={String(monthEntries.length)} />
                <Mini label={t('Rest days')} value={String(monthEntries.filter((e) => e.isRestDay).length)} />
                <Mini label={t('Avg sleep')} value={`${fmt(avg(monthEntries.map((e) => e.sleepHours)))} h`} />
                <Mini label={t('Avg energy')} value={`${fmt(avg(monthEntries.map((e) => e.energy)))} /5`} />
                <Mini label={t('Avg mood')} value={`${fmt(avg(monthEntries.map((e) => e.mood)))} /5`} />
                <Mini label={t('Avg water')} value={fmt(avg(monthEntries.map((e) => e.hydrationGlasses)))} />
              </dl>
            </Card>
          </div>

          <Card className="card-pad">
            <CardHeader title={t('Check-in calendar')} icon="CalendarRange" subtitle={t('Tap a day to view or edit it')} action={
              <Segmented size="sm" label={t('Heatmap metric')} value={heat} onChange={setHeat} options={[{ value: 'checkins', label: t('Check-ins') }, { value: 'energy', label: t('Energy') }, { value: 'mood', label: t('Mood') }, { value: 'sleep', label: t('Sleep') }]} />
            } />
            <Heatmap from={heatFrom} to={today} values={heatValues} max={heat === 'checkins' ? 1 : heat === 'sleep' ? 10 : 5} color={heat === 'sleep' ? 'rgb(var(--iris))' : heat === 'mood' ? 'rgb(var(--go))' : 'rgb(var(--brand))'}
              weekStartsOn={settings.weekStartsOn} label={t('Wellness check-in heatmap')} selected={date}
              format={(v) => (!v ? t('no check-in') : heat === 'checkins' ? t('checked in') : heat === 'sleep' ? t('{n} h sleep', { n: v }) : heat === 'energy' ? t('energy {n}/5', { n: v }) : t('mood {n}/5', { n: v }))}
              onSelect={(d) => { setDate(d); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
          </Card>

          {hasHr && (
            <Card className="card-pad">
              <CardHeader title={t('Resting heart rate')} icon="HeartPulse" subtitle={t('Values you entered manually, in bpm')} />
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={series} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" tick={CHART.tick} tickLine={false} axisLine={false} minTickGap={16} />
                    <YAxis tick={CHART.tick} tickLine={false} axisLine={false} domain={['dataMin - 5', 'dataMax + 5']} width={40} />
                    <Tooltip {...CHART.tooltip} />
                    <Line type="monotone" dataKey="hr" name={t('Resting HR')} stroke="#EC4899" strokeWidth={2} dot={{ r: 2 }} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          <Card className="card-pad">
            <CardHeader title={t('History')} icon="History" subtitle={entries.length === 1 ? t('1 check-in') : t('{n} check-ins', { n: entries.length })} />
            <ul className="divide-y divide-border">
              {sorted.slice(0, 60).map((e) => (
                <li key={e.id} className={cx('flex flex-wrap items-center gap-3 py-3', e.date === date && 'bg-brand-soft/30 -mx-2 rounded-xl px-2')}>
                  <div className="w-28 shrink-0">
                    <p className="text-sm font-semibold">{formatDate(e.date, { weekday: 'short', month: 'short', day: 'numeric' })}</p>
                    {e.isRestDay && <p className="text-[11px] font-semibold text-iris-ink">{t('Rest day')}</p>}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                    {e.sleepHours !== undefined && <span className="flex items-center gap-1"><Icon name="Moon" className="h-3.5 w-3.5" />{e.sleepHours} h</span>}
                    {e.sleepQuality && <span title={t('Sleep quality')}>{FACES.sleepQuality[e.sleepQuality - 1]} {t('sleep')}</span>}
                    {e.energy && <span title={t('Energy')}>{FACES.energy[e.energy - 1]} {t('energy')}</span>}
                    {e.mood && <span title={t('Mood')}>{FACES.mood[e.mood - 1]} {t('mood')}</span>}
                    {e.hydrationGlasses ? <span className="flex items-center gap-1"><Icon name="GlassWater" className="h-3.5 w-3.5" />{e.hydrationGlasses}</span> : null}
                    {e.restingHr && <span className="flex items-center gap-1"><Icon name="HeartPulse" className="h-3.5 w-3.5" />{e.restingHr} bpm</span>}
                    {e.notes && <span className="w-full truncate text-xs text-subtle">“{e.notes}”</span>}
                  </div>
                  <div className="flex">
                    <Button size="icon" variant="ghost" icon="Pencil" aria-label={t('Edit check-in for {date}', { date: e.date })} onClick={() => { setDate(e.date); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
                    <Button size="icon" variant="ghost" icon="Trash2" aria-label={t('Delete check-in for {date}', { date: e.date })} onClick={() => setDeleting(e)} />
                  </div>
                </li>
              ))}
            </ul>
            {sorted.length > 60 && <p className="mt-2 text-xs text-subtle">{t('Showing the latest 60. Export everything from Settings or Reports.')}</p>}
          </Card>
        </>
      )}

      <p className="flex items-start gap-2 rounded-2xl border border-border bg-surface p-4 text-xs text-muted">
        <Icon name="Info" className="mt-0.5 h-4 w-4 shrink-0" />
        {t('FoundyFit is not a medical device and does not give medical advice. Recovery notes are based only on what you enter. If you have health concerns, talk to a qualified professional.')}
      </p>

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title={t('Delete this check-in?')} confirmLabel={t('Delete')}
        body={<p>{t('Your check-in for {date} will be removed. XP you earned is kept.', { date: deleting ? formatDate(deleting.date, { weekday: 'long', month: 'long', day: 'numeric' }) : '' })}</p>}
        onConfirm={async () => { if (deleting) await deleteCheckin(deleting.id); }} />
    </div>
  );
}

function Compare({ label, unit, a, b }: { label: string; unit: string; a?: number; b?: number }) {
  const diff = a !== undefined && b !== undefined ? a - b : undefined;
  return (
    <div className="rounded-xl bg-sunken p-3">
      <p className="text-[11px] font-semibold text-subtle">{label}</p>
      <p className="num mt-0.5 text-xl font-bold">{fmt(a)}<span className="text-xs font-medium text-subtle">{a !== undefined ? unit : ''}</span></p>
      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
        {diff === undefined ? t('Last week {v}', { v: fmt(b) }) : Math.abs(diff) < 0.05 ? t('Same as last week') : (
          <><Icon name="ChevronRight" className={cx('h-3 w-3', diff > 0 ? '-rotate-90' : 'rotate-90')} />{t('{v} vs last week', { v: fmt(Math.abs(diff)) })}</>
        )}
      </p>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-sunken p-3"><dt className="text-[11px] text-subtle">{label}</dt><dd className="num text-lg font-bold">{value}</dd></div>;
}
