import { useEffect, useState } from 'react';
import type { TemplateExercise, WorkoutTemplate } from '@/domain/types';
import { Button, ConfirmDialog, EmptyState, Modal } from '@/components/ui/primitives';
import { NumberInput, TextArea, TextInput } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { deleteTemplate, saveTemplate, startWorkout } from '@/services/actions';
import { useData, useSettings } from '@/hooks/useData';
import { formatClock, formatDateTime } from '@/lib/date';
import { displayDistance, displayWeight, distanceUnit, storeDistance, storeWeight, weightUnit } from '@/lib/units';
import { ExercisePicker } from './ExercisePicker';
import { ClockInput } from './ClockInput';
import { UNKNOWN_EXERCISE, useAllExercises } from './utils';
import { useUi } from '@/store/ui';

export function RoutinesTab({ onStarted }: { onStarted: () => void }) {
  const templates = useData((r) => r.templates.list());
  const active = useData((r) => r.workouts.active());
  const { map } = useAllExercises();
  const [editing, setEditing] = useState<WorkoutTemplate | 'new' | null>(null);
  const [deleting, setDeleting] = useState<WorkoutTemplate | null>(null);
  const list = [...(templates ?? [])].sort((a, b) => (b.lastUsedAt ?? b.updatedAt) - (a.lastUsedAt ?? a.updatedAt));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">Saved routines make it one tap to start a familiar workout.</p>
        <Button variant="primary" icon="Plus" onClick={() => setEditing('new')}>New routine</Button>
      </div>
      {!templates ? null : !list.length ? (
        <div className="card"><EmptyState icon="ClipboardList" title="No routines yet" body="Build a routine from scratch, or save any finished workout as a routine from History." action={<Button variant="primary" icon="Plus" onClick={() => setEditing('new')}>Create a routine</Button>} /></div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((t) => (
            <article key={t.id} className="card card-pad flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate font-display text-lg font-semibold">{t.name}</h3>
                  <p className="text-xs text-subtle">{t.exercises.length} exercise{t.exercises.length === 1 ? '' : 's'} · {t.exercises.reduce((s, e) => s + e.sets, 0)} sets{t.lastUsedAt ? ` · last used ${formatDateTime(t.lastUsedAt)}` : ''}</p>
                </div>
                <div className="flex">
                  <Button size="icon" variant="ghost" icon="Pencil" aria-label={`Edit ${t.name}`} onClick={() => setEditing(t)} />
                  <Button size="icon" variant="ghost" icon="Trash2" aria-label={`Delete ${t.name}`} onClick={() => setDeleting(t)} />
                </div>
              </div>
              {t.notes && <p className="mt-2 text-sm text-muted">{t.notes}</p>}
              <ul className="mt-3 flex-1 space-y-1 text-sm">
                {t.exercises.slice(0, 6).map((e, i) => <li key={i} className="flex justify-between gap-2"><span className="truncate">{(map.get(e.exerciseId) ?? UNKNOWN_EXERCISE(e.exerciseId)).name}</span><span className="num shrink-0 text-subtle">{e.sets}×{e.reps ?? (e.durationSec ? formatClock(e.durationSec) : '–')}</span></li>)}
                {t.exercises.length > 6 && <li className="text-xs text-subtle">+{t.exercises.length - 6} more</li>}
              </ul>
              <Button variant="primary" icon="Play" className="mt-4" disabled={!!active} onClick={async () => { await startWorkout({ template: t }); onStarted(); }}>
                {active ? 'Finish your current workout first' : 'Start routine'}
              </Button>
            </article>
          ))}
        </div>
      )}
      <RoutineEditor open={!!editing} template={editing === 'new' ? undefined : editing ?? undefined} onClose={() => setEditing(null)} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete routine?" confirmLabel="Delete"
        body={<p>“{deleting?.name}” will be deleted. Workouts you already logged with it are kept.</p>}
        onConfirm={async () => { if (deleting) await deleteTemplate(deleting.id); }} />
    </div>
  );
}

export function RoutineEditor({ open, template, initial, onClose }: { open: boolean; template?: WorkoutTemplate; initial?: Omit<WorkoutTemplate, 'id' | 'createdAt' | 'updatedAt' | 'schemaVersion'>; onClose: () => void }) {
  const settings = useSettings();
  const units = settings.units;
  const { map } = useAllExercises();
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [exercises, setExercises] = useState<TemplateExercise[]>([]);
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    const src = template ?? initial;
    setName(src?.name ?? '');
    setNotes(src?.notes ?? '');
    setExercises(src?.exercises.map((e) => ({ ...e })) ?? []);
  }, [open, template, initial]);

  const patch = (i: number, p: Partial<TemplateExercise>) => setExercises((l) => l.map((e, j) => (j === i ? { ...e, ...p } : e)));
  const move = (i: number, d: -1 | 1) => setExercises((l) => { const n = [...l]; const j = i + d; if (j < 0 || j >= n.length) return l; [n[i], n[j]] = [n[j], n[i]]; return n; });

  return (
    <>
      <Modal open={open && !picker} onClose={onClose} size="lg" title={template ? 'Edit routine' : 'New routine'} footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="primary" icon="Check" loading={busy} disabled={!name.trim()} onClick={async () => {
            setBusy(true);
            try {
              await saveTemplate({ id: template?.id, name, notes: notes.trim() || undefined, exercises, lastUsedAt: template?.lastUsedAt });
              useUi.getState().toast({ title: 'Routine saved', body: name, tone: 'success', icon: 'ClipboardList' });
              onClose();
            } finally { setBusy(false); }
          }}>Save routine</Button>
        </>
      }>
        <div className="space-y-4">
          <TextInput label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Upper body day" maxLength={60} />
          <TextArea label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
          <div className="space-y-2">
            {exercises.map((e, i) => {
              const ex = map.get(e.exerciseId) ?? UNKNOWN_EXERCISE(e.exerciseId);
              return (
                <div key={`${e.exerciseId}-${i}`} className="rounded-2xl border border-border p-3">
                  <div className="flex items-center gap-1">
                    <p className="min-w-0 flex-1 truncate text-sm font-semibold">{ex.name}</p>
                    <Button size="icon" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><Icon name="ChevronRight" className="h-4 w-4 -rotate-90" /></Button>
                    <Button size="icon" variant="ghost" aria-label="Move down" disabled={i === exercises.length - 1} onClick={() => move(i, 1)}><Icon name="ChevronRight" className="h-4 w-4 rotate-90" /></Button>
                    <Button size="icon" variant="ghost" icon="Trash2" aria-label={`Remove ${ex.name}`} onClick={() => setExercises((l) => l.filter((_, j) => j !== i))} />
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <NumberInput label="Sets" value={e.sets} onChange={(v) => patch(i, { sets: Math.max(1, Math.min(20, Math.round(v ?? 1))) })} min={1} max={20} />
                    {(ex.tracking === 'weight_reps' || ex.tracking === 'reps') && <NumberInput label="Reps" value={e.reps} onChange={(v) => patch(i, { reps: v === undefined ? undefined : Math.round(v) })} min={0} max={500} />}
                    {ex.tracking === 'weight_reps' && <NumberInput label={`Weight (${weightUnit(units)})`} value={displayWeight(e.weightKg, units)} onChange={(v) => patch(i, { weightKg: storeWeight(v, units) })} min={0} max={1000} step={0.5} />}
                    {ex.tracking === 'distance_duration' && <NumberInput label={`Distance (${distanceUnit(units)})`} value={displayDistance(e.distanceKm, units)} onChange={(v) => patch(i, { distanceKm: storeDistance(v, units) })} min={0} step={0.1} />}
                    {(ex.tracking === 'duration' || ex.tracking === 'distance_duration') && (
                      <div><p className="label">Time</p><ClockInput className="input num" value={e.durationSec} onChange={(v) => patch(i, { durationSec: v })} label={`${ex.name} time`} /></div>
                    )}
                  </div>
                </div>
              );
            })}
            {!exercises.length && <p className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted">No exercises yet.</p>}
          </div>
          <Button variant="soft" icon="Plus" className="w-full" onClick={() => setPicker(true)}>Add exercises</Button>
        </div>
      </Modal>
      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={(ids) => setExercises((l) => [...l, ...ids.map((exerciseId) => ({ exerciseId, sets: 3, reps: map.get(exerciseId)?.tracking === 'duration' ? undefined : 10, durationSec: map.get(exerciseId)?.tracking === 'duration' ? 30 : undefined }))])} />
    </>
  );
}
