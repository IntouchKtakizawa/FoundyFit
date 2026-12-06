import { useEffect, useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { CustomExercise, Equipment, Exercise, ExerciseCategory, MuscleGroup, TrackingType } from '@/domain/types';
import { EQUIPMENT_LABELS, EXERCISE_CATEGORY_LABELS, MUSCLE_LABELS, TRACKING_LABELS } from '@/domain/catalog/exercises';
import { Badge, Button, ConfirmDialog, EmptyState, Modal } from '@/components/ui/primitives';
import { ChipGroup, Select, TextInput } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { CHART } from '@/components/charts/theme';
import { deleteCustomExercise, saveCustomExercise } from '@/services/actions';
import { useData, useSettings, useWorkouts } from '@/hooks/useData';
import { formatDate } from '@/lib/date';
import { displayDistance, displayWeight } from '@/lib/units';
import { useAllExercises, exerciseHistory, metricLabel, describeSet, exName } from './utils';
import { t } from '@/i18n';
import { ExerciseFilters, useExerciseFilter } from './ExercisePicker';

export function ExerciseLibrary() {
  const { list } = useAllExercises();
  const f = useExerciseFilter(list);
  const [detail, setDetail] = useState<Exercise | null>(null);
  const [editing, setEditing] = useState<CustomExercise | 'new' | null>(null);
  const workouts = useWorkouts() ?? [];
  const usage = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of workouts) if (w.status === 'completed') for (const e of w.exercises) if (e.sets.some((s) => s.completed)) m.set(e.exerciseId, (m.get(e.exerciseId) ?? 0) + 1);
    return m;
  }, [workouts]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="w-full flex-1 sm:max-w-xl"><ExerciseFilters f={f} /></div>
        <Button variant="primary" icon="Plus" onClick={() => setEditing('new')}>{t('Custom exercise')}</Button>
      </div>
      <p className="text-xs text-subtle">{f.filtered.length === 1 ? t('1 exercise') : t('{n} exercises', { n: f.filtered.length })}</p>
      {!f.filtered.length ? (
        <div className="card"><EmptyState icon="Search" title={t('No exercises match')} body={t('Try a different search or filter, or create your own exercise.')} /></div>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {f.filtered.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => setDetail(e)} className="card flex w-full items-center gap-3 p-3 text-left transition hover:border-fg/20">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
                  <Icon name={e.category === 'cardio' ? 'HeartPulse' : e.category === 'stretching' ? 'PersonStanding' : e.category === 'mobility' ? 'Orbit' : e.category === 'sport' ? 'Trophy' : 'Dumbbell'} className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2"><span className="truncate text-sm font-semibold">{exName(e)}</span>{e.custom && <Badge>{t('Custom')}</Badge>}</span>
                  <span className="block truncate text-xs text-subtle">{e.muscles.map((m) => t(MUSCLE_LABELS[m])).join(', ') || t(EXERCISE_CATEGORY_LABELS[e.category])} · {t(EQUIPMENT_LABELS[e.equipment])}</span>
                </span>
                {!!usage.get(e.id) && <span className="num shrink-0 text-xs text-subtle">{usage.get(e.id)}×</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <ExerciseDetail exercise={detail} onClose={() => setDetail(null)} onEdit={(e) => { setDetail(null); setEditing(e); }} />
      <CustomExerciseForm open={!!editing} exercise={editing === 'new' ? undefined : editing ?? undefined} onClose={() => setEditing(null)} />
    </div>
  );
}

function ExerciseDetail({ exercise, onClose, onEdit }: { exercise: Exercise | null; onClose: () => void; onEdit: (e: CustomExercise) => void }) {
  const settings = useSettings();
  const units = settings.units;
  const workouts = useWorkouts() ?? [];
  const [confirm, setConfirm] = useState(false);
  const history = useMemo(() => (exercise ? exerciseHistory(exercise, workouts) : []), [exercise, workouts]);
  if (!exercise) return null;
  const tr = exercise.tracking;
  const allSets = history.flatMap((h) => h.sets);
  const best = allSets.length ? allSets.reduce((a, b) => {
    const score = (s: typeof a) => tr === 'weight_reps' ? (s.weightKg ?? 0) * 1000 + (s.reps ?? 0) : tr === 'reps' ? s.reps ?? 0 : tr === 'duration' ? s.durationSec ?? 0 : s.distanceKm ?? 0;
    return score(b) > score(a) ? b : a;
  }) : undefined;
  const chartData = history.map((h) => ({
    date: formatDate(h.date, { month: 'short', day: 'numeric' }),
    value: tr === 'weight_reps' ? displayWeight(h.value, units) ?? 0 : tr === 'distance_duration' ? displayDistance(h.value, units) ?? 0 : Math.round(h.value * 10) / 10,
  }));
  return (
    <>
      <Modal open={!!exercise && !confirm} onClose={onClose} title={exName(exercise)} size="lg" description={`${t(EXERCISE_CATEGORY_LABELS[exercise.category])} · ${t(EQUIPMENT_LABELS[exercise.equipment])} · ${t(TRACKING_LABELS[tr])}`}
        footer={exercise.custom ? (
          <>
            <Button variant="ghost" icon="Trash2" className="mr-auto text-danger" onClick={() => setConfirm(true)}>{t('Delete')}</Button>
            <Button variant="secondary" icon="Pencil" onClick={() => onEdit(exercise as CustomExercise)}>{t('Edit')}</Button>
          </>
        ) : undefined}>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">{exercise.muscles.map((m) => <Badge key={m}>{t(MUSCLE_LABELS[m])}</Badge>)}</div>
          {exercise.tip && <p className="flex items-start gap-2 rounded-xl bg-brand-soft/50 p-3 text-sm"><Icon name="Lightbulb" className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{exercise.custom ? exercise.tip : t(exercise.tip)}</p>}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-sunken p-3"><p className="num text-xl font-bold">{history.length}</p><p className="text-[11px] text-subtle">{t('Sessions logged')}</p></div>
            <div className="rounded-xl bg-sunken p-3"><p className="num text-xl font-bold">{best ? describeSet(best, tr, units) : '–'}</p><p className="text-[11px] text-subtle">{t('Best single set')}</p></div>
          </div>
          {chartData.length >= 2 ? (
            <div>
              <p className="label">{t('{metric} per session', { metric: metricLabel(tr, units) })}</p>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" tick={CHART.tick} tickLine={false} axisLine={false} />
                    <YAxis tick={CHART.tick} tickLine={false} axisLine={false} width={44} />
                    <Tooltip {...CHART.tooltip} />
                    <Line type="monotone" dataKey="value" name={metricLabel(tr, units)} stroke={CHART.brand} strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted">{history.length ? t('Log this exercise in one more session to see a chart of your history.') : t('You haven’t logged this exercise yet.')}</p>
          )}
          <p className="text-xs text-subtle">{t('History is shown for your own reference. Progress at a pace that feels right for you.')}</p>
        </div>
      </Modal>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title={t('Delete custom exercise?')} confirmLabel={t('Delete')}
        body={t('It will be removed from the library. Past workouts that used it keep their sets but will show it as a removed exercise.')}
        onConfirm={async () => { await deleteCustomExercise(exercise.id); onClose(); }} />
    </>
  );
}

function CustomExerciseForm({ open, exercise, onClose }: { open: boolean; exercise?: CustomExercise; onClose: () => void }) {
  const existing = useData((r) => r.exercises.list());
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ExerciseCategory>('strength');
  const [muscles, setMuscles] = useState<MuscleGroup[]>([]);
  const [equipment, setEquipment] = useState<Equipment>('bodyweight');
  const [tracking, setTracking] = useState<TrackingType>('weight_reps');
  const [tip, setTip] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setName(exercise?.name ?? ''); setCategory(exercise?.category ?? 'strength'); setMuscles(exercise?.muscles ?? []);
    setEquipment(exercise?.equipment ?? 'bodyweight'); setTracking(exercise?.tracking ?? 'weight_reps'); setTip(exercise?.tip ?? '');
  }, [open, exercise]);
  const dup = !!name.trim() && (existing ?? []).some((e) => e.id !== exercise?.id && e.name.toLowerCase() === name.trim().toLowerCase());
  return (
    <Modal open={open} onClose={onClose} title={exercise ? t('Edit custom exercise') : t('New custom exercise')} size="lg" footer={
      <>
        <Button variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
        <Button variant="primary" icon="Check" loading={busy} disabled={!name.trim() || dup} onClick={async () => {
          setBusy(true);
          try { await saveCustomExercise({ id: exercise?.id, name, category, muscles, equipment, tracking, tip: tip.trim() || undefined }); onClose(); } finally { setBusy(false); }
        }}>{t('Save exercise')}</Button>
      </>
    }>
      <div className="space-y-4">
        <TextInput label={t('Name')} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={t('e.g. Sandbag carry')} hint={dup ? t('You already have a custom exercise with this name.') : undefined} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Select label={t('Category')} value={category} onChange={(e) => setCategory(e.target.value as ExerciseCategory)}>
            {Object.entries(EXERCISE_CATEGORY_LABELS).map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
          </Select>
          <Select label={t('Equipment')} value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment)}>
            {Object.entries(EQUIPMENT_LABELS).map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
          </Select>
          <Select label={t('Track by')} value={tracking} onChange={(e) => setTracking(e.target.value as TrackingType)}>
            {Object.entries(TRACKING_LABELS).map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
          </Select>
        </div>
        <div>
          <p className="label">{t('Muscle groups')}</p>
          <ChipGroup label={t('Muscle groups')} value={muscles} onChange={setMuscles} options={(Object.keys(MUSCLE_LABELS) as MuscleGroup[]).map((m) => ({ value: m, label: t(MUSCLE_LABELS[m]) }))} />
        </div>
        <TextInput label={t('Tip (optional)')} value={tip} onChange={(e) => setTip(e.target.value)} maxLength={160} placeholder={t('A cue to remember')} />
      </div>
    </Modal>
  );
}
