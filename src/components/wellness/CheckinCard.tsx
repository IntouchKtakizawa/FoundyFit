import { useEffect, useState } from 'react';
import type { WellnessEntry } from '@/domain/types';
import { recoveryStatus } from '@/domain/stats';
import { Badge, Button, cx } from '@/components/ui/primitives';
import { NumberInput, Scale5, Stepper, Toggle } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { saveCheckin } from '@/services/actions';
import { formatDate, type DateKey } from '@/lib/date';
import { t } from '@/i18n';

export const FACES = {
  sleepQuality: ['😣', '😕', '😐', '🙂', '😌'],
  energy: ['🪫', '😮‍💨', '😐', '⚡', '🚀'],
  mood: ['😞', '😕', '😐', '🙂', '😄'],
  soreness: ['😌', '🙂', '😐', '😬', '🥴'],
};

interface Draft {
  sleepHours?: number; sleepQuality?: number; hydrationGlasses: number; energy?: number; mood?: number;
  soreness?: number; restingHr?: number; isRestDay: boolean; notes: string;
}

const fromEntry = (e?: WellnessEntry): Draft => ({
  sleepHours: e?.sleepHours, sleepQuality: e?.sleepQuality, hydrationGlasses: e?.hydrationGlasses ?? 0, energy: e?.energy, mood: e?.mood,
  soreness: e?.soreness, restingHr: e?.restingHr, isRestDay: !!e?.isRestDay, notes: e?.notes ?? '',
});

export function CheckinCard({ date, entry, loaded, today, onDate }: { date: DateKey; entry?: WellnessEntry; loaded: boolean; today: DateKey; onDate: (d: DateKey) => void }) {
  const [d, setD] = useState<Draft>(fromEntry(entry));
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  // Reload the form when the day (or the stored entry after a save) changes.
  useEffect(() => { if (loaded) { setD(fromEntry(entry)); setDirty(false); } }, [date, loaded, entry?.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => { setD((cur) => ({ ...cur, [k]: v })); setDirty(true); };
  const status = recoveryStatus(entry);
  const tone = status.level === 'fresh' ? 'bg-go-soft text-go-ink' : status.level === 'easy' ? 'bg-iris-soft text-iris-ink' : 'bg-sunken text-muted';

  async function save() {
    setBusy(true);
    try {
      await saveCheckin({
        date, sleepHours: d.sleepHours, sleepQuality: d.sleepQuality, hydrationGlasses: d.hydrationGlasses || undefined, energy: d.energy, mood: d.mood,
        soreness: d.soreness, restingHr: d.restingHr, isRestDay: d.isRestDay || undefined, notes: d.notes.trim() || undefined,
      });
      setDirty(false);
    } finally { setBusy(false); }
  }

  return (
    <section className="card overflow-hidden" aria-labelledby="checkin-title">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:p-5">
        <div>
          <p className="eyebrow">{t('Wellness check-in')}</p>
          <h2 id="checkin-title" className="text-xl font-bold">{date === today ? t('How are you today?') : t('How were you on {date}?', { date: formatDate(date, { weekday: 'long', month: 'short', day: 'numeric' }) })}</h2>
          <p className="text-xs text-subtle">{t('Every field is optional. Only you can see this.')}</p>
        </div>
        <div className="flex items-center gap-2">
          {date !== today && <Button size="sm" variant="ghost" onClick={() => onDate(today)}>{t('Today')}</Button>}
          <input type="date" className="input w-auto" value={date} max={today} onChange={(e) => e.target.value && onDate(e.target.value)} aria-label={t('Check-in date')} />
        </div>
      </div>

      <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-2">
        <div className="space-y-5">
          <div className="grid grid-cols-[1fr_auto] items-end gap-3">
            <NumberInput label={<span className="flex items-center gap-1.5"><Icon name="Moon" className="h-3.5 w-3.5" />{t('Sleep last night')}</span>} value={d.sleepHours} onChange={(v) => set('sleepHours', v)} min={0} max={16} step={0.25} suffix={t('hours')} placeholder={t('e.g. 7.5')} />
            <div className="flex gap-1 pb-0.5">
              {[6, 7, 8].map((h) => <button key={h} type="button" className={cx('chip', d.sleepHours === h && 'chip-on')} onClick={() => set('sleepHours', h)}>{h}h</button>)}
            </div>
          </div>
          <Scale5 label={t('Sleep quality')} faces={FACES.sleepQuality} value={d.sleepQuality} onChange={(v) => set('sleepQuality', v)} lowLabel={t('Restless')} highLabel={t('Restful')} />
          <div>
            <p className="label flex items-center gap-1.5"><Icon name="GlassWater" className="h-3.5 w-3.5" />{t('Hydration')}</p>
            <div className="flex items-center gap-3">
              <Stepper label={t('Glasses of water')} value={d.hydrationGlasses} onChange={(v) => set('hydrationGlasses', v)} min={0} max={20} suffix={t('glasses')} />
              <div className="flex flex-wrap gap-0.5" aria-hidden>{Array.from({ length: Math.min(d.hydrationGlasses, 12) }, (_, i) => <Icon key={i} name="GlassWater" className="h-4 w-4 text-[#0EA5E9]" />)}</div>
            </div>
          </div>
          <NumberInput label={<span className="flex items-center gap-1.5"><Icon name="HeartPulse" className="h-3.5 w-3.5" />{t('Resting heart rate (optional)')}</span>} value={d.restingHr} onChange={(v) => set('restingHr', v === undefined ? undefined : Math.round(v))} min={30} max={220} suffix="bpm" hint={t('Only if you measured it yourself or read it from a device.')} />
        </div>
        <div className="space-y-5">
          <Scale5 label={t('Energy')} faces={FACES.energy} value={d.energy} onChange={(v) => set('energy', v)} lowLabel={t('Running low')} highLabel={t('Buzzing')} />
          <Scale5 label={t('Mood')} faces={FACES.mood} value={d.mood} onChange={(v) => set('mood', v)} lowLabel={t('Low')} highLabel={t('Great')} />
          <Scale5 label={t('Muscle soreness (how sore you feel)')} faces={FACES.soreness} value={d.soreness} onChange={(v) => set('soreness', v)} lowLabel={t('Not sore')} highLabel={t('Very sore')} />
          <div className="rounded-2xl border border-border px-3">
            <Toggle checked={d.isRestDay} onChange={(v) => set('isRestDay', v)} label={t('This is a rest day')} description={t('Recovery is part of the plan and earns XP too.')} />
          </div>
        </div>
        <div className="lg:col-span-2">
          <label className="label" htmlFor="wnotes">{t('Notes (optional)')}</label>
          <textarea id="wnotes" className="input resize-y" rows={2} maxLength={1000} value={d.notes} onChange={(e) => set('notes', e.target.value)} placeholder={t('Anything on your mind, how you slept, what helped…')} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-border bg-bg/60 p-4 sm:px-5">
        <div className={cx('flex min-w-0 flex-1 items-start gap-2 rounded-xl px-3 py-2 text-sm', tone)}>
          <Icon name={status.level === 'fresh' ? 'Sparkles' : status.level === 'easy' ? 'BedDouble' : 'Info'} className="mt-0.5 h-4 w-4 shrink-0" />
          <span><span className="font-semibold">{t(status.label)}.</span> {t(status.detail)}</span>
        </div>
        {entry && !dirty && <Badge color="#22C55E"><Icon name="Check" className="h-3 w-3" />{t('Saved')}</Badge>}
        <Button variant="primary" icon="Check" loading={busy} disabled={!dirty && !!entry} onClick={save}>{entry ? t('Update check-in') : t('Save check-in')}</Button>
      </div>
    </section>
  );
}
