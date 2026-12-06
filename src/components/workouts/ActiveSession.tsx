import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Exercise, ExerciseSet, Workout, WorkoutExercise } from '@/domain/types';
import { Badge, Button, ConfirmDialog, Modal, ProgressBar, cx } from '@/components/ui/primitives';
import { NumberInput, TextArea } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { discardWorkout, finishWorkout, newSet, updateWorkout } from '@/services/actions';
import { useNow, useSettings, useWorkouts } from '@/hooks/useData';
import { formatClock } from '@/lib/date';
import { uid } from '@/lib/id';
import { displayDistance, displayWeight, distanceUnit, storeDistance, storeWeight, weightUnit, type Units } from '@/lib/units';
import { EQUIPMENT_LABELS } from '@/domain/catalog/exercises';
import { ExercisePicker } from './ExercisePicker';
import { ClockInput } from './ClockInput';
import { UNKNOWN_EXERCISE, exName, lastPerformance, summarizeSets, useAllExercises } from './utils';
import { t } from '@/i18n';

const REST_PRESETS = [30, 60, 90, 120];

export function ActiveSession({ workout }: { workout: Workout }) {
  const settings = useSettings();
  const units = settings.units;
  const now = useNow();
  const workouts = useWorkouts() ?? [];
  const { map } = useAllExercises();
  const [w, setW] = useState(workout);
  const latest = useRef(workout);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const [picker, setPicker] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [restOffer, setRestOffer] = useState(false);
  const [rest, setRest] = useState<{ endsAt: number; total: number } | null>(null);
  const [busy, setBusy] = useState(false);

  // Reset local state when a different workout becomes active.
  useEffect(() => { setW(workout); latest.current = workout; }, [workout.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = undefined; }
    await updateWorkout(latest.current);
  }, []);
  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); updateWorkout(latest.current); } }, []);

  const update = (fn: (w: Workout) => Workout) => {
    const next = fn(latest.current);
    latest.current = next;
    setW(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { timer.current = undefined; updateWorkout(latest.current); }, 350);
  };
  const updateEx = (exId: string, fn: (e: WorkoutExercise) => WorkoutExercise) =>
    update((cur) => ({ ...cur, exercises: cur.exercises.map((e) => (e.id === exId ? fn(e) : e)) }));
  const updateSet = (exId: string, setId: string, patch: Partial<ExerciseSet>) =>
    updateEx(exId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));
  const move = (idx: number, dir: -1 | 1) => update((cur) => {
    const list = [...cur.exercises];
    const j = idx + dir;
    if (j < 0 || j >= list.length) return cur;
    [list[idx], list[j]] = [list[j], list[idx]];
    return { ...cur, exercises: list };
  });

  const elapsed = Math.max(0, (now - w.startedAt) / 1000);
  const allSets = w.exercises.flatMap((e) => e.sets);
  const doneSets = allSets.filter((s) => s.completed).length;
  const restLeft = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;

  useEffect(() => {
    if (rest && restLeft === 0) {
      try { navigator.vibrate?.(200); } catch { /* unsupported */ }
      const tm = setTimeout(() => setRest(null), 4000);
      return () => clearTimeout(tm);
    }
  }, [rest, restLeft]);

  const toggleSet = (exId: string, s: ExerciseSet) => {
    updateSet(exId, s.id, { completed: !s.completed });
    if (!s.completed) { setRestOffer(true); }
  };

  return (
    <section className="card overflow-hidden" aria-label={t('Workout in progress')}>
      <div className="border-b border-border bg-brand-soft/40 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="eyebrow flex items-center gap-1.5"><span className="h-2 w-2 animate-pulse rounded-full bg-go" />{t('Workout in progress')}</p>
            <input
              className="mt-1 w-full rounded-lg bg-transparent font-display text-2xl font-bold outline-none focus:bg-surface/70 focus:px-2"
              value={w.name === 'Workout' ? t('Workout') : w.name} maxLength={60} aria-label={t('Workout name')}
              onChange={(e) => update((cur) => ({ ...cur, name: e.target.value }))}
            />
          </div>
          <div className="text-right">
            <p className="num text-3xl font-bold" aria-label={t('Elapsed time')}>{formatClock(elapsed)}</p>
            <p className="text-xs text-subtle">{t('{done}/{total} sets done', { done: doneSets, total: allSets.length })}</p>
          </div>
        </div>
        <ProgressBar className="mt-3" value={doneSets} max={Math.max(1, allSets.length)} tone="go" label={t('Sets completed')} />
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {!w.exercises.length && (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted">
            {t('Add your first exercise to start logging sets.')}
          </div>
        )}
        {w.exercises.map((we, idx) => (
          <ExerciseBlock
            key={we.id} we={we} ex={map.get(we.exerciseId) ?? UNKNOWN_EXERCISE(we.exerciseId)} units={units}
            last={lastPerformance(we.exerciseId, workouts, w.id)}
            first={idx === 0} lastIdx={idx === w.exercises.length - 1}
            onMove={(d) => move(idx, d)}
            onRemove={() => update((cur) => ({ ...cur, exercises: cur.exercises.filter((e) => e.id !== we.id) }))}
            onNotes={(notes) => updateEx(we.id, (e) => ({ ...e, notes }))}
            onAddSet={() => updateEx(we.id, (e) => ({ ...e, sets: [...e.sets, newSet(e.sets[e.sets.length - 1])] }))}
            onRemoveSet={(sid) => updateEx(we.id, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== sid) }))}
            onSet={(sid, patch) => updateSet(we.id, sid, patch)}
            onToggle={(s) => toggleSet(we.id, s)}
          />
        ))}
        <Button variant="soft" icon="Plus" className="w-full" onClick={() => setPicker(true)}>{t('Add exercise')}</Button>

        <details className="rounded-2xl border border-border bg-bg p-4">
          <summary className="cursor-pointer text-sm font-semibold">{t('Workout notes & effort')}</summary>
          <div className="mt-3 space-y-3">
            <TextArea label={t('Notes')} value={w.notes ?? ''} maxLength={1000} onChange={(e) => update((cur) => ({ ...cur, notes: e.target.value }))} placeholder={t('How did it feel? Anything to remember next time?')} />
            <RpePicker label={t('Overall perceived effort (optional)')} value={w.rpe} onChange={(rpe) => update((cur) => ({ ...cur, rpe }))} />
          </div>
        </details>

        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" icon="Trash2" className="text-danger" onClick={() => setDiscardOpen(true)}>{t('Discard')}</Button>
          <div className="flex-1" />
          <Button variant="go" size="lg" icon="Check" onClick={async () => { await flush(); setFinishOpen(true); }}>{t('Finish workout')}</Button>
        </div>
      </div>

      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={(ids) => update((cur) => ({
        ...cur,
        exercises: [...cur.exercises, ...ids.map((exerciseId) => {
          const prev = lastPerformance(exerciseId, workouts, cur.id);
          const seed = prev?.sets.filter((s) => s.completed) ?? [];
          const sets: ExerciseSet[] = seed.length
            ? seed.map((s) => ({ id: uid('set'), weightKg: s.weightKg, reps: s.reps, durationSec: s.durationSec, distanceKm: s.distanceKm, completed: false }))
            : [newSet()];
          return { id: uid('we'), exerciseId, sets };
        })],
      }))} />

      <Modal open={finishOpen} onClose={() => setFinishOpen(false)} title={t('Finish workout?')} size="sm" footer={
        <>
          {doneSets === 0 && <Button variant="ghost" icon="Trash2" className="mr-auto text-danger" onClick={() => { setFinishOpen(false); setDiscardOpen(true); }}>{t('Discard instead')}</Button>}
          <Button variant="secondary" onClick={() => setFinishOpen(false)}>{t('Keep going')}</Button>
          <Button variant="go" icon="Check" loading={busy} disabled={doneSets === 0} onClick={async () => {
            setBusy(true);
            try { await flush(); await finishWorkout(latest.current); setFinishOpen(false); } finally { setBusy(false); }
          }}>{t('Finish')}</Button>
        </>
      }>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label={t('Duration')} value={formatClock(elapsed)} />
          <Stat label={t('Sets done')} value={`${doneSets}`} />
          <Stat label={t('Exercises')} value={`${w.exercises.length}`} />
        </div>
        {doneSets === 0 && <p className="mt-3 rounded-xl bg-brand-soft p-3 text-sm text-brand-strong">{t('No sets are ticked yet. Tick the sets you completed to finish, or discard this session.')}</p>}
        {doneSets > 0 && doneSets < allSets.length && <p className="mt-3 text-sm text-muted">{t('{n} set(s) aren’t ticked. That’s fine. Only completed sets count toward your history.', { n: allSets.length - doneSets })}</p>}
        <p className="mt-3 rounded-xl bg-go-soft p-3 text-sm text-go-ink">{t('Nice work. Remember to rest, hydrate and give muscles time to recover between similar sessions.')}</p>
      </Modal>

      <ConfirmDialog
        open={discardOpen} onClose={() => setDiscardOpen(false)} title={t('Discard this workout?')} confirmLabel={t('Discard')}
        body={t('The sets you logged in this session will be deleted. This can’t be undone.')}
        onConfirm={async () => { if (timer.current) clearTimeout(timer.current); timer.current = undefined; await discardWorkout(w.id); }}
      />

      <AnimatePresence>
        {(restOffer || rest) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
            className="fixed inset-x-3 bottom-24 z-40 mx-auto flex max-w-md flex-wrap items-center gap-2 rounded-2xl border border-border bg-elevated p-2.5 shadow-pop lg:bottom-6"
            role="timer" aria-live="polite"
          >
            {rest ? (
              <>
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-iris-soft text-iris-ink"><Icon name="Timer" className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-subtle">{restLeft ? t('Rest') : t('Rest complete')}</p>
                  <p className="num text-xl font-bold">{restLeft ? formatClock(restLeft) : t('Ready when you are')}</p>
                </div>
                {restLeft > 0 && <Button size="sm" variant="secondary" onClick={() => setRest({ ...rest, endsAt: rest.endsAt + 15000, total: rest.total + 15 })}>{t('+15s')}</Button>}
                <Button size="sm" variant="ghost" onClick={() => setRest(null)}>{restLeft ? t('Skip') : t('Close')}</Button>
              </>
            ) : (
              <>
                <span className="px-1 text-sm font-semibold">{t('Rest?')}</span>
                {REST_PRESETS.map((s) => (
                  <Button key={s} size="sm" variant="soft" onClick={() => { setRest({ endsAt: Date.now() + s * 1000, total: s }); setRestOffer(false); }}>{s < 60 ? t('{n}s', { n: s }) : t('{n} min', { n: s / 60 })}</Button>
                ))}
                <Button size="icon" variant="ghost" icon="X" aria-label={t('No rest timer')} onClick={() => setRestOffer(false)} />
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-sunken p-3"><p className="num text-xl font-bold">{value}</p><p className="text-[11px] text-subtle">{label}</p></div>;
}

export function RpePicker({ value, onChange, label }: { value?: number; onChange: (v: number | undefined) => void; label: string }) {
  return (
    <div>
      <p className="label">{label}</p>
      <div className="flex flex-wrap gap-1">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
          <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(value === v ? undefined : v)}
            className={cx('h-8 w-8 rounded-lg border text-xs font-semibold', value === v ? 'border-brand bg-brand text-white' : 'border-border bg-surface text-muted hover:text-fg')}>{v}</button>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-subtle">{t('1 = very easy, 10 = very hard. Just a note for yourself.')}</p>
    </div>
  );
}

function ExerciseBlock({ we, ex, units, last, first, lastIdx, onMove, onRemove, onNotes, onAddSet, onRemoveSet, onSet, onToggle }: {
  we: WorkoutExercise; ex: Exercise; units: Units; last?: { workout: Workout; sets: ExerciseSet[] };
  first: boolean; lastIdx: boolean; onMove: (d: -1 | 1) => void; onRemove: () => void; onNotes: (n: string) => void;
  onAddSet: () => void; onRemoveSet: (id: string) => void; onSet: (id: string, p: Partial<ExerciseSet>) => void; onToggle: (s: ExerciseSet) => void;
}) {
  const [showNotes, setShowNotes] = useState(!!we.notes);
  const tr = ex.tracking;
  const head = 'px-1 text-[11px] font-semibold uppercase tracking-wide text-subtle';
  const cols = tr === 'weight_reps' || tr === 'distance_duration' ? 'grid-cols-[2rem_1fr_1fr_3.25rem_2.5rem_2rem]' : 'grid-cols-[2rem_1fr_3.25rem_2.5rem_2rem]';
  return (
    <article className="rounded-2xl border border-border bg-surface p-3 sm:p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-base font-semibold">{exName(ex)}</h3>
          <p className="text-xs text-subtle">
            {t(EQUIPMENT_LABELS[ex.equipment])}
            {last && <> · {t('Last time:')} <span className="text-muted">{summarizeSets(last.sets, tr, units)}</span></>}
          </p>
        </div>
        <Button size="icon" variant="ghost" icon="StickyNote" aria-label={t('Exercise notes')} aria-pressed={showNotes} onClick={() => setShowNotes((v) => !v)} />
        <Button size="icon" variant="ghost" aria-label={t('Move up')} disabled={first} onClick={() => onMove(-1)}><Icon name="ChevronRight" className="h-4 w-4 -rotate-90" /></Button>
        <Button size="icon" variant="ghost" aria-label={t('Move down')} disabled={lastIdx} onClick={() => onMove(1)}><Icon name="ChevronRight" className="h-4 w-4 rotate-90" /></Button>
        <Button size="icon" variant="ghost" icon="Trash2" aria-label={t('Remove {name}', { name: exName(ex) })} onClick={onRemove} />
      </div>
      {ex.tip && <p className="mt-1 flex items-start gap-1.5 text-xs text-muted"><Icon name="Lightbulb" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />{ex.custom ? ex.tip : t(ex.tip)}</p>}
      {showNotes && (
        <textarea className="input mt-2 text-sm" rows={2} placeholder={t('Notes for this exercise')} value={we.notes ?? ''} maxLength={500} onChange={(e) => onNotes(e.target.value)} aria-label={t('{name} notes', { name: exName(ex) })} />
      )}

      <div className="mt-3 space-y-1.5">
        <div className={cx('grid items-center gap-1.5', cols)}>
          <span className={head}>{t('Set')}</span>
          {tr === 'weight_reps' && <><span className={head}>{weightUnit(units)}</span><span className={head}>{t('Reps')}</span></>}
          {tr === 'reps' && <span className={head}>{t('Reps')}</span>}
          {tr === 'duration' && <span className={head}>{t('Time')}</span>}
          {tr === 'distance_duration' && <><span className={head}>{distanceUnit(units)}</span><span className={head}>{t('Time')}</span></>}
          <span className={head}>RPE</span>
          <span className={cx(head, 'text-center')}>{t('Done')}</span>
          <span />
        </div>
        {we.sets.map((s, i) => (
          <div key={s.id} className={cx('grid items-center gap-1.5 rounded-xl', cols, s.completed && 'bg-go-soft/60')}>
            <span className="num pl-2 text-sm font-semibold text-muted">{i + 1}</span>
            {tr === 'weight_reps' && (
              <>
                <NumberInput value={displayWeight(s.weightKg, units)} onChange={(v) => onSet(s.id, { weightKg: storeWeight(v, units) })} min={0} max={1000} step={0.5} placeholder="0" />
                <NumberInput value={s.reps} onChange={(v) => onSet(s.id, { reps: v === undefined ? undefined : Math.round(v) })} min={0} max={500} placeholder="0" />
              </>
            )}
            {tr === 'reps' && <NumberInput value={s.reps} onChange={(v) => onSet(s.id, { reps: v === undefined ? undefined : Math.round(v) })} min={0} max={1000} placeholder="0" />}
            {tr === 'duration' && <ClockInput value={s.durationSec} onChange={(v) => onSet(s.id, { durationSec: v })} label={t('Set {n} time', { n: i + 1 })} />}
            {tr === 'distance_duration' && (
              <>
                <NumberInput value={displayDistance(s.distanceKm, units)} onChange={(v) => onSet(s.id, { distanceKm: storeDistance(v, units) })} min={0} max={500} step={0.1} placeholder="0" />
                <ClockInput value={s.durationSec} onChange={(v) => onSet(s.id, { durationSec: v })} label={t('Set {n} time', { n: i + 1 })} />
              </>
            )}
            <select className="input px-1 py-2 text-center text-xs" value={s.rpe ?? ''} onChange={(e) => onSet(s.id, { rpe: e.target.value ? Number(e.target.value) : undefined })} aria-label={t('Set {n} perceived effort', { n: i + 1 })}>
              <option value="">–</option>
              {Array.from({ length: 10 }, (_, k) => k + 1).map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
            <button type="button" role="checkbox" aria-checked={s.completed} aria-label={t('Mark set {n} complete', { n: i + 1 })} onClick={() => onToggle(s)}
              className={cx('mx-auto grid h-9 w-9 place-items-center rounded-xl border-2 transition active:scale-90', s.completed ? 'border-go bg-go text-white' : 'border-border text-transparent hover:border-go')}>
              <Icon name="Check" className="h-5 w-5" />
            </button>
            <button type="button" className="grid h-8 w-8 place-items-center rounded-lg text-subtle hover:bg-sunken hover:text-danger" aria-label={t('Remove set {n}', { n: i + 1 })} onClick={() => onRemoveSet(s.id)}>
              <Icon name="X" className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <Button size="sm" variant="ghost" icon="Plus" onClick={onAddSet}>{t('Add set')}</Button>
        {ex.custom && <Badge>{t('Custom')}</Badge>}
      </div>
    </article>
  );
}
