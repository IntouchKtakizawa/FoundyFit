import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { Card, CardHeader, PageHeader, Button, EmptyState, Badge, cx } from '@/components/ui/primitives';
import { Segmented, Select } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { Heatmap } from '@/components/charts/Heatmap';
import { CHART } from '@/components/charts/theme';
import { useSettings, useSnapshot, useToday, useData } from '@/hooks/useData';
import { completedOccurrences } from '@/domain/stats';
import { CATEGORIES, categoryMeta } from '@/domain/catalog/activities';
import { ACHIEVEMENT_MAP, RARITY_META } from '@/domain/catalog/achievements';
import { EXERCISES } from '@/domain/catalog/exercises';
import { addDays, diffDays, eachDay, formatDate, formatDuration, monthKey, startOfWeek, toDateKey, type DateKey } from '@/lib/date';
import { displayDistance, displayWeight, distanceUnit, weightUnit } from '@/lib/units';
import { downloadText, exportActivitiesCsv, exportBackup, exportWellnessCsv, exportWorkoutsCsv } from '@/data/backup';
import { markExported } from '@/services/actions';
import { APP_VERSION } from '@/lib/version';
import { useUi } from '@/store/ui';
import { t } from '@/i18n';
import { exName, woName } from '@/components/workouts/utils';

type RangeId = '7' | '30' | '90' | 'year' | 'all' | 'custom';

export default function Reports() {
  const snap = useSnapshot();
  const settings = useSettings();
  const today = useToday();
  const custom = useData((r) => r.exercises.list()) ?? [];
  const [range, setRange] = useState<RangeId>('30');
  const [cFrom, setCFrom] = useState(addDays(today, -29));
  const [cTo, setCTo] = useState(today);
  const [exerciseId, setExerciseId] = useState<string>('');
  const units = settings.units;

  const earliest = useMemo(() => {
    const dates = [...(snap?.activities ?? []).map((a) => a.date), ...(snap?.wellness ?? []).map((w) => w.date)].sort();
    return dates[0] ?? today;
  }, [snap, today]);

  const [from, to] = useMemo((): [DateKey, DateKey] => {
    if (range === 'custom') return cFrom <= cTo ? [cFrom, cTo] : [cTo, cFrom];
    if (range === 'year') return [`${today.slice(0, 4)}-01-01`, today];
    if (range === 'all') return [earliest < today ? earliest : addDays(today, -29), today];
    return [addDays(today, -(Number(range) - 1)), today];
  }, [range, cFrom, cTo, today, earliest]);
  const span = diffDays(to, from) + 1;
  const prevFrom = addDays(from, -span), prevTo = addDays(from, -1);

  const r = useMemo(() => {
    if (!snap) return null;
    const occ = completedOccurrences(snap.activities);
    const inR = (d: string, a = from, b = to) => d >= a && d <= b;
    const cur = occ.filter((o) => inR(o.date));
    const prev = occ.filter((o) => inR(o.date, prevFrom, prevTo));
    const summarise = (list: typeof occ, a: string, b: string) => {
      const active = list.filter((o) => o.category !== 'rest');
      return {
        sessions: active.length,
        minutes: active.reduce((s, o) => s + o.durationMin, 0),
        days: new Set(active.map((o) => o.date)).size,
        distance: list.reduce((s, o) => s + o.distanceKm, 0),
        workouts: snap.workouts.filter((w) => w.status === 'completed' && inR(w.date, a, b)).length,
        checkins: snap.wellness.filter((w) => inR(w.date, a, b)).length,
        rest: new Set([...list.filter((o) => o.category === 'rest').map((o) => o.date), ...snap.wellness.filter((w) => w.isRestDay && inR(w.date, a, b)).map((w) => w.date)]).size,
        xp: snap.ledger.filter((e) => inR(e.dateKey, a, b)).reduce((s, e) => s + e.xp, 0),
      };
    };
    // Bucket by day (≤ 62 days), week (≤ 1 year) or month.
    const bucket = span <= 62 ? 'day' : span <= 371 ? 'week' : 'month';
    const keyOf = (d: string) => (bucket === 'day' ? d : bucket === 'week' ? startOfWeek(d, settings.weekStartsOn) : monthKey(d));
    const keys: string[] = [];
    for (const d of eachDay(from, to)) { const k = keyOf(d); if (keys[keys.length - 1] !== k) keys.push(k); }
    const series = keys.map((k) => {
      const row: Record<string, number | string> = { key: k, label: bucket === 'month' ? formatDate(`${k}-01`, { month: 'short', year: '2-digit' }) : formatDate(k, { month: 'short', day: 'numeric' }) };
      for (const c of CATEGORIES) if (c.id !== 'rest') row[c.id] = 0;
      return row;
    });
    const idx = new Map(series.map((s, i) => [s.key as string, i]));
    for (const o of cur) if (o.category !== 'rest') { const row = series[idx.get(keyOf(o.date))!]; if (row) row[o.category] = (row[o.category] as number) + Math.max(1, o.durationMin); }
    const usedCats = CATEGORIES.filter((c) => c.id !== 'rest' && cur.some((o) => o.category === c.id));
    const byCat = CATEGORIES.map((c) => ({ ...c, count: cur.filter((o) => o.category === c.id).length, minutes: cur.filter((o) => o.category === c.id).reduce((s, o) => s + o.durationMin, 0) })).filter((c) => c.count).sort((a, b) => b.count - a.count);
    const wellness = snap.wellness.filter((w) => inR(w.date)).sort((a, b) => a.date.localeCompare(b.date));
    const heat: Record<string, number> = {};
    for (const o of cur) if (o.category !== 'rest') heat[o.date] = (heat[o.date] ?? 0) + Math.max(1, o.durationMin);
    const workouts = snap.workouts.filter((w) => w.status === 'completed' && inR(w.date)).sort((a, b) => b.startedAt - a.startedAt);
    const challenges = snap.challenges.filter((c) => c.status === 'completed' && c.completedAt && inR(toDateKey(new Date(c.completedAt))));
    const unlocks = snap.unlocks.filter((u) => inR(toDateKey(new Date(u.unlockedAt)))).sort((a, b) => b.unlockedAt - a.unlockedAt);
    return { cur: summarise(cur, from, to), prev: summarise(prev, prevFrom, prevTo), series, usedCats, byCat, wellness, heat, workouts, challenges, unlocks, bucket };
  }, [snap, from, to, prevFrom, prevTo, span, settings.weekStartsOn]);

  // Exercise performance history (all time, independent of range so trends make sense).
  const exerciseOptions = useMemo(() => {
    const used = new Set<string>();
    for (const w of snap?.workouts ?? []) if (w.status === 'completed') for (const e of w.exercises) if (e.sets.some((s) => s.completed)) used.add(e.exerciseId);
    const all = new Map([...EXERCISES, ...custom].map((e) => [e.id, e]));
    return [...used].map((id) => all.get(id)).filter((e): e is NonNullable<typeof e> => !!e).sort((a, b) => a.name.localeCompare(b.name));
  }, [snap, custom]);
  const ex = exerciseOptions.find((e) => e.id === exerciseId) ?? exerciseOptions[0];
  const exSeries = useMemo(() => {
    if (!ex || !snap) return [];
    return snap.workouts.filter((w) => w.status === 'completed').sort((a, b) => a.startedAt - b.startedAt).flatMap((w) => {
      const sets = w.exercises.filter((e) => e.exerciseId === ex.id).flatMap((e) => e.sets.filter((s) => s.completed));
      if (!sets.length) return [];
      return [{
        label: formatDate(w.date, { month: 'short', day: 'numeric' }),
        topWeight: displayWeight(Math.max(0, ...sets.map((s) => s.weightKg ?? 0)), units) ?? 0,
        reps: sets.reduce((s, x) => s + (x.reps ?? 0), 0),
        minutes: Math.round(sets.reduce((s, x) => s + (x.durationSec ?? 0), 0) / 6) / 10,
        distance: displayDistance(sets.reduce((s, x) => s + (x.distanceKm ?? 0), 0), units) ?? 0,
        sets: sets.length,
      }];
    });
  }, [ex, snap, units]);

  async function exportCsv(kind: 'activities' | 'wellness' | 'workouts') {
    const text = kind === 'activities' ? await exportActivitiesCsv(from, to) : kind === 'wellness' ? await exportWellnessCsv(from, to) : await exportWorkoutsCsv(from, to);
    downloadText(`foundyfit-${kind}-${from}-to-${to}.csv`, text, 'text/csv');
    useUi.getState().toast({ title: t('CSV exported'), body: t('{kind} · {from} to {to}', { kind: t(kind === 'activities' ? 'Activities' : kind === 'wellness' ? 'Wellness' : 'Workouts'), from, to }), tone: 'success', icon: 'FileSpreadsheet' });
  }
  async function exportJson() {
    const b = await exportBackup(APP_VERSION);
    downloadText(`foundyfit-backup-${today}.json`, JSON.stringify(b, null, 2));
    await markExported();
    useUi.getState().toast({ title: t('Backup exported'), body: t('Full JSON backup of all your data.'), tone: 'success', icon: 'FileJson' });
  }

  return (
    <div>
      <PageHeader
        title={t('Reports')}
        subtitle={t('Factual summaries of what you logged. No judgements, no predictions.')}
        actions={
          <>
            <Button size="sm" icon="FileSpreadsheet" onClick={() => exportCsv('activities')}>{t('Activities CSV')}</Button>
            <Button size="sm" icon="FileSpreadsheet" onClick={() => exportCsv('wellness')}>{t('Wellness CSV')}</Button>
            <Button size="sm" icon="FileSpreadsheet" onClick={() => exportCsv('workouts')}>{t('Workouts CSV')}</Button>
            <Button size="sm" variant="soft" icon="FileJson" onClick={exportJson}>{t('JSON backup')}</Button>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap items-end gap-3">
        <Segmented label={t('Date range')} value={range} onChange={setRange} size="sm" options={[
          { value: '7', label: t('7 days') }, { value: '30', label: t('30 days') }, { value: '90', label: t('90 days') }, { value: 'year', label: t('This year') }, { value: 'all', label: t('All time') }, { value: 'custom', label: t('Custom') },
        ]} />
        {range === 'custom' && (
          <div className="flex items-center gap-2 text-sm">
            <input type="date" className="input w-auto" value={cFrom} max={today} onChange={(e) => e.target.value && setCFrom(e.target.value)} aria-label={t('From date')} />
            <span className="text-subtle">{t('to')}</span>
            <input type="date" className="input w-auto" value={cTo} max={today} onChange={(e) => e.target.value && setCTo(e.target.value)} aria-label={t('To date')} />
          </div>
        )}
        <p className="text-xs text-subtle">{formatDate(from, { month: 'short', day: 'numeric', year: 'numeric' })} – {formatDate(to, { month: 'short', day: 'numeric', year: 'numeric' })} · {t('compared with the {n} days before', { n: span })}</p>
      </div>

      {!r ? <div className="h-64" /> : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label={t('Sessions')} value={r.cur.sessions} prev={r.prev.sessions} icon="Activity" />
            <StatCard label={t('Active time')} value={r.cur.minutes} prev={r.prev.minutes} icon="Timer" format={formatDuration} />
            <StatCard label={t('Active days')} value={r.cur.days} prev={r.prev.days} icon="CalendarCheck" />
            <StatCard label={t('Distance ({unit})', { unit: distanceUnit(units) })} value={displayDistance(r.cur.distance, units) ?? 0} prev={displayDistance(r.prev.distance, units) ?? 0} icon="Route" />
            <StatCard label={t('Workouts logged')} value={r.cur.workouts} prev={r.prev.workouts} icon="Dumbbell" />
            <StatCard label={t('Check-ins')} value={r.cur.checkins} prev={r.prev.checkins} icon="HeartHandshake" />
            <StatCard label={t('Rest days')} value={r.cur.rest} prev={r.prev.rest} icon="BedDouble" />
            <StatCard label={t('XP earned')} value={r.cur.xp} prev={r.prev.xp} icon="Sparkles" />
          </div>

          <Card className="card-pad">
            <CardHeader title={r.bucket === 'day' ? t('Daily activity') : r.bucket === 'week' ? t('Weekly activity') : t('Monthly activity')} icon="BarChart3" subtitle={t('Active minutes by activity type')} />
            {!r.usedCats.length ? <EmptyState icon="BarChart3" title={t('No activity in this range')} body={t('Try a longer range, or log an activity.')} /> : (
              <div className="h-64">
                <ResponsiveContainer>
                  <BarChart data={r.series} margin={{ left: -18, right: 4, top: 4 }}>
                    <CartesianGrid vertical={false} stroke={CHART.grid} strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={CHART.tick} tickLine={false} axisLine={false} minTickGap={16} />
                    <YAxis tick={CHART.tick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip {...CHART.tooltip} formatter={(v: number, n: string) => [formatDuration(v), t(categoryMeta(n as never).label)]} />
                    {r.usedCats.map((c, i) => <Bar key={c.id} dataKey={c.id} stackId="a" fill={c.color} radius={i === r.usedCats.length - 1 ? [4, 4, 0, 0] : 0} maxBarSize={36} />)}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="card-pad">
              <CardHeader title={t('Activity types')} icon="Shuffle" />
              {!r.byCat.length ? <EmptyState icon="Shuffle" title={t('Nothing logged yet')} /> : (
                <ul className="space-y-3">
                  {r.byCat.map((c) => (
                    <li key={c.id}>
                      <div className="mb-1 flex items-center justify-between text-sm"><span className="flex items-center gap-2 font-semibold"><Icon name={c.icon} className="h-4 w-4" style={{ color: c.color }} />{t(c.label)}</span><span className="text-xs text-subtle">{c.count} · {formatDuration(c.minutes)}</span></div>
                      <div className="h-2 overflow-hidden rounded-full bg-sunken"><div className="h-full rounded-full" style={{ width: `${(c.count / r.byCat[0].count) * 100}%`, background: c.color }} /></div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="card-pad">
              <CardHeader title={t('Activity heatmap')} icon="CalendarDays" subtitle={t('Active minutes per day')} />
              <Heatmap from={span > 371 ? addDays(to, -370) : from} to={to} values={r.heat} weekStartsOn={settings.weekStartsOn} label={t('Active minutes heatmap')} format={(v) => (v ? formatDuration(v) : t('No activity'))} />
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="card-pad">
              <CardHeader title={t('Sleep trend')} icon="Moon" subtitle={t('Hours you logged')} />
              {!r.wellness.some((w) => w.sleepHours) ? <EmptyState icon="Moon" title={t('No sleep logged in this range')} /> : (
                <div className="h-52"><ResponsiveContainer>
                  <LineChart data={r.wellness.filter((w) => w.sleepHours).map((w) => ({ label: formatDate(w.date, { month: 'short', day: 'numeric' }), hours: w.sleepHours, quality: w.sleepQuality }))} margin={{ left: -18, right: 8 }}>
                    <CartesianGrid vertical={false} stroke={CHART.grid} strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={CHART.tick} tickLine={false} axisLine={false} minTickGap={16} />
                    <YAxis tick={CHART.tick} tickLine={false} axisLine={false} domain={[0, 'auto']} />
                    <Tooltip {...CHART.tooltip} />
                    <Line type="monotone" dataKey="hours" name={t('Sleep (h)')} stroke={CHART.iris} strokeWidth={2.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer></div>
              )}
            </Card>
            <Card className="card-pad">
              <CardHeader title={t('Energy & recovery')} icon="BatteryMedium" subtitle={t('Energy and soreness you reported (1–5)')} />
              {!r.wellness.some((w) => w.energy || w.soreness) ? <EmptyState icon="BatteryMedium" title={t('No check-ins in this range')} /> : (
                <div className="h-52"><ResponsiveContainer>
                  <LineChart data={r.wellness.map((w) => ({ label: formatDate(w.date, { month: 'short', day: 'numeric' }), energy: w.energy, soreness: w.soreness, mood: w.mood }))} margin={{ left: -24, right: 8 }}>
                    <CartesianGrid vertical={false} stroke={CHART.grid} strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={CHART.tick} tickLine={false} axisLine={false} minTickGap={16} />
                    <YAxis tick={CHART.tick} tickLine={false} axisLine={false} domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} />
                    <Tooltip {...CHART.tooltip} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line connectNulls type="monotone" dataKey="energy" name={t('Energy')} stroke={CHART.brand} strokeWidth={2.5} dot={false} />
                    <Line connectNulls type="monotone" dataKey="mood" name={t('Mood')} stroke={CHART.go} strokeWidth={2} dot={false} />
                    <Line connectNulls type="monotone" dataKey="soreness" name={t('Soreness')} stroke={CHART.iris} strokeWidth={2} strokeDasharray="4 3" dot={false} />
                  </LineChart>
                </ResponsiveContainer></div>
              )}
              <p className="mt-2 text-xs text-subtle">{r.cur.rest === 1 ? t('Recovery: 1 rest day recorded in this range.') : t('Recovery: {n} rest days recorded in this range.', { n: r.cur.rest })}</p>
            </Card>
          </div>

          <Card className="card-pad">
            <CardHeader title={t('Exercise performance history')} icon="TrendingUp" subtitle={t('What you logged per session. Progress at your own pace.')} action={exerciseOptions.length > 0 && (
              <Select label={<span className="sr-only">{t('Exercise')}</span>} value={ex?.id ?? ''} onChange={(e) => setExerciseId(e.target.value)} className="w-52">
                {exerciseOptions.map((e) => <option key={e.id} value={e.id}>{exName(e)}</option>)}
              </Select>
            )} />
            {!ex ? <EmptyState icon="Dumbbell" title={t('No logged exercises yet')} body={t('Finish a workout in Workouts to see per-exercise history.')} /> : (
              <div className="h-56"><ResponsiveContainer>
                <LineChart data={exSeries} margin={{ left: -12, right: 8 }}>
                  <CartesianGrid vertical={false} stroke={CHART.grid} strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={CHART.tick} tickLine={false} axisLine={false} minTickGap={16} />
                  <YAxis tick={CHART.tick} tickLine={false} axisLine={false} />
                  <Tooltip {...CHART.tooltip} />
                  {ex.tracking === 'weight_reps' && <Line type="monotone" dataKey="topWeight" name={t('Heaviest set ({unit})', { unit: weightUnit(units) })} stroke={CHART.brand} strokeWidth={2.5} />}
                  {(ex.tracking === 'reps' || ex.tracking === 'weight_reps') && <Line type="monotone" dataKey="reps" name={t('Total reps')} stroke={CHART.iris} strokeWidth={2} />}
                  {ex.tracking === 'duration' && <Line type="monotone" dataKey="minutes" name={t('Minutes')} stroke={CHART.go} strokeWidth={2.5} />}
                  {ex.tracking === 'distance_duration' && <Line type="monotone" dataKey="distance" name={t('Distance ({unit})', { unit: distanceUnit(units) })} stroke={CHART.go} strokeWidth={2.5} />}
                </LineChart>
              </ResponsiveContainer></div>
            )}
          </Card>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="card-pad">
              <CardHeader title={t('Workout history')} icon="Dumbbell" subtitle={t('{n} in range', { n: r.workouts.length })} />
              {!r.workouts.length ? <EmptyState icon="Dumbbell" title={t('No workouts in range')} /> : (
                <ul className="max-h-72 space-y-1 overflow-y-auto">
                  {r.workouts.map((w) => (
                    <li key={w.id} className="rounded-xl p-2 hover:bg-sunken">
                      <p className="text-sm font-semibold">{woName(w)}</p>
                      <p className="text-xs text-subtle">{formatDate(w.date)} · {formatDuration(Math.round(((w.endedAt ?? w.startedAt) - w.startedAt) / 60000))} · {t('{n} sets', { n: w.exercises.reduce((s, e) => s + e.sets.filter((x) => x.completed).length, 0) })}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="card-pad">
              <CardHeader title={t('Challenges completed')} icon="Flag" subtitle={t('{n} in range', { n: r.challenges.length })} />
              {!r.challenges.length ? <EmptyState icon="Flag" title={t('None in this range')} /> : (
                <ul className="max-h-72 space-y-1 overflow-y-auto">
                  {r.challenges.map((c) => <li key={c.id} className="flex items-center gap-2 rounded-xl p-2 text-sm"><Icon name={c.icon} className="h-4 w-4 text-go" /><span className="flex-1 truncate font-semibold">{t(c.title)}</span><Badge>{t(c.period)}</Badge></li>)}
                </ul>
              )}
            </Card>
            <Card className="card-pad">
              <CardHeader title={t('Achievements unlocked')} icon="Award" subtitle={t('{n} in range', { n: r.unlocks.length })} />
              {!r.unlocks.length ? <EmptyState icon="Award" title={t('None in this range')} /> : (
                <ul className="max-h-72 space-y-1 overflow-y-auto">
                  {r.unlocks.map((u) => { const a = ACHIEVEMENT_MAP[u.id]; if (!a) return null; return (
                    <li key={u.id} className="flex items-center gap-2 rounded-xl p-2 text-sm">
                      <span className="grid h-7 w-7 place-items-center rounded-full text-white" style={{ background: RARITY_META[a.rarity].color }}><Icon name={a.icon} className="h-3.5 w-3.5" /></span>
                      <span className="flex-1 truncate font-semibold">{t(a.name)}</span>
                      <span className="text-xs text-subtle">{formatDate(toDateKey(new Date(u.unlockedAt)), { month: 'short', day: 'numeric' })}</span>
                    </li>
                  ); })}
                </ul>
              )}
            </Card>
          </div>
          <p className="text-center text-xs text-subtle">{t('Reports describe only what you entered. FoundyFit does not diagnose, predict health outcomes or give medical advice.')}</p>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, prev, icon, format = (v: number) => v.toLocaleString() }: { label: string; value: number; prev: number; icon: string; format?: (v: number) => string }) {
  const diff = value - prev;
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between"><p className="text-xs font-semibold text-muted">{label}</p><Icon name={icon} className="h-4 w-4 text-subtle" /></div>
      <p className="num mt-1 text-2xl font-bold">{format(value)}</p>
      <p className={cx('mt-0.5 text-[11px] text-subtle')}>{diff === 0 ? t('Same as previous period') : t('{arrow} {v} vs previous period', { arrow: diff > 0 ? '↑' : '↓', v: format(Math.abs(diff)) })}</p>
    </Card>
  );
}
