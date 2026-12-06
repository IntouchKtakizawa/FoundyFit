import { useEffect, useMemo, useState } from 'react';
import type { Exercise, ExerciseCategory, MuscleGroup } from '@/domain/types';
import { EQUIPMENT_LABELS, EXERCISE_CATEGORY_LABELS, MUSCLE_LABELS } from '@/domain/catalog/exercises';
import { Badge, Button, Modal, cx } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { exName, useAllExercises } from './utils';
import { t } from '@/i18n';

export function useExerciseFilter(list: Exercise[]) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<ExerciseCategory | 'all'>('all');
  const [muscle, setMuscle] = useState<MuscleGroup | 'all'>('all');
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return list.filter((e) =>
      (cat === 'all' || e.category === cat) &&
      (muscle === 'all' || e.muscles.includes(muscle)) &&
      (!needle || e.name.toLowerCase().includes(needle) || exName(e).toLowerCase().includes(needle) || e.muscles.some((m) => MUSCLE_LABELS[m].toLowerCase().includes(needle) || t(MUSCLE_LABELS[m]).toLowerCase().includes(needle))));
  }, [list, q, cat, muscle]);
  return { q, setQ, cat, setCat, muscle, setMuscle, filtered };
}

export function ExerciseFilters({ f }: { f: ReturnType<typeof useExerciseFilter> }) {
  return (
    <div className="space-y-3">
      <div className="relative">
        <Icon name="Search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
        <input className="input pl-9" placeholder={t('Search exercises or muscles')} value={f.q} onChange={(e) => f.setQ(e.target.value)} aria-label={t('Search exercises')} />
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none" role="group" aria-label={t('Category')}>
        {(['all', ...Object.keys(EXERCISE_CATEGORY_LABELS)] as (ExerciseCategory | 'all')[]).map((c) => (
          <button key={c} type="button" aria-pressed={f.cat === c} onClick={() => f.setCat(c)} className={cx('chip shrink-0', f.cat === c && 'chip-on')}>
            {c === 'all' ? t('All') : t(EXERCISE_CATEGORY_LABELS[c])}
          </button>
        ))}
      </div>
      <div className="relative w-full sm:w-56">
        <select className="input appearance-none pr-9" value={f.muscle} onChange={(e) => f.setMuscle(e.target.value as MuscleGroup | 'all')} aria-label={t('Muscle group')}>
          <option value="all">{t('All muscle groups')}</option>
          {(Object.keys(MUSCLE_LABELS) as MuscleGroup[]).map((m) => <option key={m} value={m}>{t(MUSCLE_LABELS[m])}</option>)}
        </select>
        <Icon name="ChevronRight" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 text-subtle" />
      </div>
    </div>
  );
}

export function ExercisePicker({ open, onClose, onPick, title }: { open: boolean; onClose: () => void; onPick: (ids: string[]) => void; title?: string }) {
  const { list } = useAllExercises();
  const f = useExerciseFilter(list);
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => { if (open) setPicked([]); }, [open]);
  return (
    <Modal open={open} onClose={onClose} title={title ?? t('Add exercises')} size="lg" footer={
      <>
        <Button variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
        <Button variant="primary" icon="Plus" disabled={!picked.length} onClick={() => { onPick(picked); onClose(); }}>
          {picked.length === 1 ? t('Add 1 exercise') : picked.length ? t('Add {n} exercises', { n: picked.length }) : t('Add')}
        </Button>
      </>
    }>
      <ExerciseFilters f={f} />
      <ul className="mt-3 divide-y divide-border">
        {f.filtered.map((e) => {
          const on = picked.includes(e.id);
          return (
            <li key={e.id}>
              <button type="button" aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== e.id) : [...picked, e.id])}
                className={cx('flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-sunken', on && 'bg-brand-soft/50')}>
                <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-md border', on ? 'border-brand bg-brand text-white' : 'border-border')}>
                  {on && <Icon name="Check" className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{exName(e)}{e.custom && <Badge className="ml-2">{t('Custom')}</Badge>}</span>
                  <span className="block truncate text-xs text-subtle">{e.muscles.map((m) => t(MUSCLE_LABELS[m])).join(', ')} · {t(EQUIPMENT_LABELS[e.equipment])}</span>
                </span>
              </button>
            </li>
          );
        })}
        {!f.filtered.length && <li className="py-8 text-center text-sm text-muted">{t('No exercises match. Try another search, or create a custom exercise in the Exercises tab.')}</li>}
      </ul>
    </Modal>
  );
}
