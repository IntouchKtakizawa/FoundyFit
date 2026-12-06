import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { MuscleGroup, Workout, WorkoutTemplate } from '@/domain/types';
import { Button, Card, CardHeader, ConfirmDialog, EmptyState, PageHeader, PageSkeleton } from '@/components/ui/primitives';
import { Segmented } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { ActiveSession } from '@/components/workouts/ActiveSession';
import { RoutineEditor, RoutinesTab } from '@/components/workouts/Routines';
import { ExerciseLibrary } from '@/components/workouts/ExerciseLibrary';
import { UNKNOWN_EXERCISE, exName, summarizeSets, useAllExercises, woName, workoutStats } from '@/components/workouts/utils';
import { deleteWorkout, startWorkout, templateFromWorkout } from '@/services/actions';
import { useData, useNow, useSettings, useToday, useWorkouts } from '@/hooks/useData';
import { addDays, formatClock, formatDate, formatDuration, relativeDay, startOfWeek } from '@/lib/date';
import { MUSCLE_LABELS } from '@/domain/catalog/exercises';
import { useUi } from '@/store/ui';
import { t } from '@/i18n';

type Tab = 'log' | 'routines' | 'exercises' | 'history';

export default function Workouts() {
  const [params, setParams] = useSearchParams();
  const tab = (['log', 'routines', 'exercises', 'history'].includes(params.get('tab') ?? '') ? params.get('tab') : 'log') as Tab;
  const setTab = (t: Tab) => setParams(t === 'log' ? {} : { tab: t }, { replace: true });
  const workouts = useWorkouts();
  const active = useData((r) => r.workouts.active());
  const now = useNow();

  if (!workouts) return <PageSkeleton />;

  return (
    <div>
      <PageHeader
        title={t('Workouts')}
        subtitle={t('Log sessions set by set, save routines and look back on your training.')}
        actions={<Segmented label={t('Workout sections')} value={tab} onChange={setTab} options={[
          { value: 'log', label: t('Log'), icon: 'Dumbbell' }, { value: 'routines', label: t('Routines'), icon: 'ClipboardList' },
          { value: 'exercises', label: t('Exercises'), icon: 'Search' }, { value: 'history', label: t('History'), icon: 'History' },
        ]} />}
      />
      {active && tab !== 'log' && (
        <button type="button" onClick={() => setTab('log')} className="mb-4 flex w-full items-center gap-3 rounded-2xl border border-go/40 bg-go-soft p-3 text-left text-go-ink">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-go" />
          <span className="flex-1 text-sm font-semibold">{t('{name} in progress', { name: woName(active) })} · <span className="num">{formatClock((now - active.startedAt) / 1000)}</span></span>
          <span className="text-sm font-semibold">{t('Resume')}</span><Icon name="ChevronRight" className="h-4 w-4" />
        </button>
      )}
      {tab === 'log' && (active ? <ActiveSession workout={active} /> : <StartPanel workouts={workouts} onRoutines={() => setTab('routines')} onHistory={() => setTab('history')} />)}
      {tab === 'routines' && <RoutinesTab onStarted={() => setTab('log')} />}
      {tab === 'exercises' && <ExerciseLibrary />}
      {tab === 'history' && <HistoryTab workouts={workouts} onStarted={() => setTab('log')} />}
    </div>
  );
}

function StartPanel({ workouts, onRoutines, onHistory }: { workouts: Workout[]; onRoutines: () => void; onHistory: () => void }) {
  const templates = useData((r) => r.templates.list()) ?? [];
  const settings = useSettings();
  const today = useToday();
  const { map } = useAllExercises();
  const done = workouts.filter((w) => w.status === 'completed').sort((a, b) => b.startedAt - a.startedAt);
  const weekStart = startOfWeek(today, settings.weekStartsOn);
  const thisWeek = done.filter((w) => w.date >= weekStart);
  const recentTemplates = [...templates].sort((a, b) => (b.lastUsedAt ?? b.updatedAt) - (a.lastUsedAt ?? a.updatedAt)).slice(0, 3);
  const lastByMuscle = useMemo(() => {
    const m = new Map<string, string>();
    for (const w of done) for (const e of w.exercises) if (e.sets.some((s) => s.completed)) for (const mg of (map.get(e.exerciseId)?.muscles ?? [])) if (!m.has(mg)) m.set(mg, w.date);
    return m;
  }, [done, map]);
  const yesterday = addDays(today, -1);
  const recentlyWorked = [...lastByMuscle.entries()].filter(([, d]) => d === today || d === yesterday).map(([m]) => t(MUSCLE_LABELS[m as MuscleGroup] ?? m));

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <Card className="card-pad overflow-hidden">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand text-white shadow-brand"><Icon name="Dumbbell" className="h-7 w-7" /></span>
            <div className="flex-1">
              <h2 className="text-xl font-bold">{t('Ready when you are')}</h2>
              <p className="text-sm text-muted">{t('Start an empty session and add exercises as you go. You can stop at any time.')}</p>
            </div>
            <Button variant="primary" size="lg" icon="Play" onClick={() => startWorkout({ name: 'Workout' })}>{t('Start empty workout')}</Button>
          </div>
        </Card>

        <Card className="card-pad">
          <CardHeader title={t('Start from a routine')} icon="ClipboardList" action={<Button size="sm" variant="ghost" iconRight="ChevronRight" onClick={onRoutines}>{t('All routines')}</Button>} />
          {!recentTemplates.length ? (
            <p className="text-sm text-muted">{t('No routines yet.')} <button type="button" className="font-semibold text-brand" onClick={onRoutines}>{t('Create a routine')}</button> {t('to start familiar workouts in one tap.')}</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-3">
              {recentTemplates.map((tpl: WorkoutTemplate) => (
                <button key={tpl.id} type="button" onClick={() => startWorkout({ template: tpl })} className="rounded-2xl border border-border p-3 text-left transition hover:border-brand">
                  <p className="truncate font-semibold">{tpl.name}</p>
                  <p className="text-xs text-subtle">{t('{n} exercises', { n: tpl.exercises.length })}</p>
                  <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-brand"><Icon name="Play" className="h-3.5 w-3.5" />{t('Start')}</p>
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card className="card-pad">
          <CardHeader title={t('Repeat a recent workout')} icon="Repeat" action={done.length > 0 && <Button size="sm" variant="ghost" iconRight="ChevronRight" onClick={onHistory}>{t('History')}</Button>} />
          {!done.length ? <p className="text-sm text-muted">{t('Finished workouts appear here so you can repeat them.')}</p> : (
            <ul className="divide-y divide-border">
              {done.slice(0, 3).map((w) => {
                const st = workoutStats(w);
                return (
                  <li key={w.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{woName(w)}</p>
                      <p className="text-xs text-subtle">{relativeDay(w.date, today)} · {formatDuration(st.minutes)} · {t('{n} sets', { n: st.done })}</p>
                    </div>
                    <Button size="sm" variant="secondary" icon="Copy" onClick={() => startWorkout({ copyOf: w })}>{t('Repeat')}</Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="space-y-4">
        <Card className="card-pad">
          <p className="eyebrow">{t('This week')}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-sunken p-3"><p className="num text-2xl font-bold">{thisWeek.length}</p><p className="text-[11px] text-subtle">{t('Workouts')}</p></div>
            <div className="rounded-xl bg-sunken p-3"><p className="num text-2xl font-bold">{thisWeek.reduce((s, w) => s + workoutStats(w).done, 0)}</p><p className="text-[11px] text-subtle">{t('Sets done')}</p></div>
          </div>
        </Card>
        <Card className="card-pad">
          <p className="flex items-center gap-2 text-sm font-semibold"><Icon name="BedDouble" className="h-4 w-4 text-iris" />{t('Recovery counts')}</p>
          <p className="mt-1 text-sm text-muted">{t('Give muscles time to recover between similar sessions. Rest days, sleep and gentle movement are all part of getting stronger.')}</p>
          {recentlyWorked.length > 0 && <p className="mt-2 text-xs text-subtle">{t('Recently trained: {list}.', { list: recentlyWorked.slice(0, 5).join(', ') })}</p>}
        </Card>
      </div>
    </div>
  );
}

function HistoryTab({ workouts, onStarted }: { workouts: Workout[]; onStarted: () => void }) {
  const settings = useSettings();
  const today = useToday();
  const active = useData((r) => r.workouts.active());
  const { map } = useAllExercises();
  const [deleting, setDeleting] = useState<Workout | null>(null);
  const [asRoutine, setAsRoutine] = useState<ReturnType<typeof templateFromWorkout> | null>(null);
  const done = workouts.filter((w) => w.status === 'completed').sort((a, b) => b.startedAt - a.startedAt);
  if (!done.length) {
    return <div className="card"><EmptyState icon="History" title={t('No workouts yet')} body={t('Finish your first session and it will show up here with every set you logged.')} /></div>;
  }
  return (
    <div className="space-y-3">
      {done.map((w) => {
        const st = workoutStats(w);
        return (
          <article key={w.id} className="card card-pad">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate font-display text-lg font-semibold">{woName(w)}</h3>
                <p className="text-xs text-subtle">{formatDate(w.date, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })} · {relativeDay(w.date, today)}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                <Button size="sm" variant="secondary" icon="Copy" disabled={!!active} title={active ? t('Finish your current workout first') : undefined}
                  onClick={async () => { await startWorkout({ copyOf: w }); useUi.getState().toast({ title: t('Workout started'), body: t('Copied from {name}', { name: woName(w) }), tone: 'success', icon: 'Play' }); onStarted(); }}>{t('Repeat')}</Button>
                <Button size="sm" variant="ghost" icon="ClipboardList" onClick={() => setAsRoutine(templateFromWorkout(w))}>{t('Save as routine')}</Button>
                <Button size="icon" variant="ghost" icon="Trash2" aria-label={t('Delete {name}', { name: woName(w) })} onClick={() => setDeleting(w)} />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              <span className="flex items-center gap-1.5"><Icon name="Clock" className="h-4 w-4 text-subtle" />{formatDuration(st.minutes)}</span>
              <span className="flex items-center gap-1.5"><Icon name="ListChecks" className="h-4 w-4 text-subtle" />{t('{n} sets', { n: st.done })}</span>
              <span className="flex items-center gap-1.5"><Icon name="Dumbbell" className="h-4 w-4 text-subtle" />{t('{n} exercises', { n: st.exercises })}</span>
              {w.rpe && <span className="flex items-center gap-1.5"><Icon name="Activity" className="h-4 w-4 text-subtle" />{t('Effort {n}/10', { n: w.rpe })}</span>}
            </div>
            <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              {w.exercises.map((e) => {
                const ex = map.get(e.exerciseId) ?? UNKNOWN_EXERCISE(e.exerciseId);
                return <li key={e.id} className="flex justify-between gap-2 border-b border-border/60 py-1"><span className="truncate">{exName(ex)}</span><span className="num shrink-0 text-subtle">{summarizeSets(e.sets, ex.tracking, settings.units)}</span></li>;
              })}
            </ul>
            {w.notes && <p className="mt-3 rounded-xl bg-sunken p-3 text-sm text-muted">{w.notes}</p>}
          </article>
        );
      })}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title={t('Delete workout?')} confirmLabel={t('Delete')}
        body={<p>{t('“{name}” and its calendar entry will be removed. XP you already earned is kept.', { name: deleting ? woName(deleting) : '' })}</p>}
        onConfirm={async () => { if (deleting) await deleteWorkout(deleting); }} />
      <RoutineEditor open={!!asRoutine} initial={asRoutine ?? undefined} onClose={() => setAsRoutine(null)} />
    </div>
  );
}
