import { useEffect, useMemo, useState } from 'react';
import { t } from '@/i18n';
import type { Activity, ActivityCategory, Recurrence, RecurrenceFreq } from '@/domain/types';
import { CATEGORIES, CALENDAR_COLORS, categoryMeta } from '@/domain/catalog/activities';
import { describeRecurrence } from '@/domain/recurrence';
import { Modal, Button, cx, ConfirmDialog } from '@/components/ui/primitives';
import { TextInput, TextArea, NumberInput, Toggle, Segmented, Field } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { saveActivity, deleteActivity, skipOccurrence, endSeriesFrom, type ActivityInput } from '@/services/actions';
import { distanceUnit, displayDistance, storeDistance } from '@/lib/units';
import { useSettings } from '@/hooks/useData';
import { addDays, formatDate, todayKey, weekday, type DateKey } from '@/lib/date';
import { useUi } from '@/store/ui';

export interface ActivityFormProps {
  open: boolean;
  onClose: () => void;
  activity?: Activity; // edit mode
  occurrenceDate?: DateKey; // which occurrence was opened (recurring)
  preset?: { date?: DateKey; category?: ActivityCategory };
}

// Localised weekday names via Intl, from a known Sunday (index 0 = Sunday).
const SUNDAY = '2026-12-06';
const weekdayName = (i: number, style: 'narrow' | 'long') => formatDate(addDays(SUNDAY, i), { weekday: style });

export function ActivityForm({ open, onClose, activity, occurrenceDate, preset }: ActivityFormProps) {
  const settings = useSettings();
  const units = settings.units;
  const today = todayKey();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ActivityCategory>('walking');
  const [date, setDate] = useState<DateKey>(today);
  const [startTime, setStartTime] = useState('');
  const [duration, setDuration] = useState<number | undefined>(30);
  const [distance, setDistance] = useState<number | undefined>();
  const [rpe, setRpe] = useState<number | undefined>();
  const [notes, setNotes] = useState('');
  const [color, setColor] = useState<string | undefined>();
  const [repeat, setRepeat] = useState<'none' | RecurrenceFreq>('none');
  const [every, setEvery] = useState(1);
  const [byWeekday, setByWeekday] = useState<number[]>([]);
  const [ends, setEnds] = useState<'never' | 'until' | 'count'>('never');
  const [until, setUntil] = useState<DateKey>('');
  const [count, setCount] = useState(10);
  const [reminder, setReminder] = useState(true);
  const [markDone, setMarkDone] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<null | 'delete'>(null);

  useEffect(() => {
    if (!open) return;
    const a = activity;
    const cat = a?.category ?? preset?.category ?? 'walking';
    setName(a?.name ?? '');
    setCategory(cat);
    setDate(a?.date ?? preset?.date ?? today);
    setStartTime(a?.startTime ?? '');
    setDuration(a ? a.durationMin : categoryMeta(cat).defaultMinutes);
    setDistance(displayDistance(a?.distanceKm, units));
    setRpe(a?.rpe);
    setNotes(a?.notes ?? '');
    setColor(a?.color);
    setRepeat(a?.recurrence?.freq ?? 'none');
    setEvery(a?.recurrence?.interval ?? 1);
    setByWeekday(a?.recurrence?.byWeekday ?? []);
    setEnds(a?.recurrence?.until ? 'until' : a?.recurrence?.count ? 'count' : 'never');
    setUntil(a?.recurrence?.until ?? '');
    setCount(a?.recurrence?.count ?? 10);
    setReminder(a?.reminder ?? true);
    setMarkDone(!a && (preset?.date ?? today) <= today);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activity?.id]);

  const meta = categoryMeta(category);
  const recurrence: Recurrence | undefined = useMemo(() => {
    if (repeat === 'none') return undefined;
    return {
      freq: repeat, interval: Math.max(1, every),
      byWeekday: repeat === 'weekly' ? (byWeekday.length ? byWeekday : [weekday(date)]) : undefined,
      until: ends === 'until' && until ? until : undefined,
      count: ends === 'count' ? Math.max(1, count) : undefined,
    };
  }, [repeat, every, byWeekday, ends, until, count, date]);

  const canComplete = !activity && date <= today;
  const valid = !!date && (duration ?? 0) >= 0 && (duration ?? 0) <= 24 * 60;

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!valid) return;
    setBusy(true);
    try {
      const input: ActivityInput = {
        id: activity?.id, name: name.trim() || t(meta.label), category, date, startTime: startTime || undefined,
        durationMin: duration ?? 0, distanceKm: meta.hasDistance ? storeDistance(distance, units) : undefined, rpe, notes: notes.trim() || undefined,
        color, recurrence, reminder: !!startTime && reminder, workoutId: activity?.workoutId,
      };
      await saveActivity(input, { completeNow: canComplete && markDone });
      if (!canComplete || !markDone) useUi.getState().toast({ title: activity ? t('Activity updated') : t('Added to your calendar'), body: `${input.name} · ${describeRecurrence(recurrence)}`, tone: 'success', icon: 'CalendarCheck' });
      onClose();
    } finally {
      setBusy(false);
    }
  }

  const isSeries = !!activity?.recurrence;

  return (
    <>
      <Modal
        open={open && !confirm}
        onClose={onClose}
        size="lg"
        title={activity ? t('Edit activity') : t('Log or plan an activity')}
        description={activity ? undefined : t('Record something you did, or schedule it for later.')}
        footer={
          <>
            {activity && <Button variant="ghost" icon="Trash2" className="mr-auto text-danger" onClick={() => setConfirm('delete')}>{t('Delete')}</Button>}
            <Button variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
            <Button variant="primary" loading={busy} disabled={!valid} onClick={() => submit()} icon={canComplete && markDone ? 'Check' : 'CalendarPlus'}>
              {activity ? t('Save changes') : canComplete && markDone ? t('Log it') : t('Add to calendar')}
            </Button>
          </>
        }
      >
        <form onSubmit={submit} className="space-y-5">
          <fieldset>
            <legend className="label">{t('Activity type')}</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id} type="button" aria-pressed={category === c.id}
                  onClick={() => { setCategory(c.id); if (!activity) setDuration(c.defaultMinutes); }}
                  className={cx('flex flex-col items-center gap-1 rounded-xl border p-2.5 text-[11px] font-semibold transition', category === c.id ? 'border-brand bg-brand-soft text-brand-strong' : 'border-border bg-surface text-muted hover:border-fg/20 hover:text-fg')}
                >
                  <span className="grid h-8 w-8 place-items-center rounded-lg" style={{ background: `${c.color}22`, color: c.color }}><Icon name={c.icon} className="h-4 w-4" /></span>
                  {t(c.label)}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label={t('Name')} placeholder={t(meta.label)} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
            <TextInput label={t('Date')} type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            <TextInput label={t('Start time (optional)')} type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            <NumberInput label={t('Duration')} value={duration} onChange={setDuration} min={0} max={1440} suffix={t('min')} />
            {meta.hasDistance && <NumberInput label={t('Distance (optional)')} value={distance} onChange={setDistance} min={0} max={1000} step={0.1} suffix={distanceUnit(units)} />}
            <Field label={t('Perceived effort (optional)')} hint={t('How it felt, 1 = very easy, 10 = very hard. Just for your notes.')}>
              <div className="flex flex-wrap gap-1">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
                  <button key={v} type="button" aria-pressed={rpe === v} onClick={() => setRpe(rpe === v ? undefined : v)} className={cx('h-8 w-8 rounded-lg border text-xs font-semibold', rpe === v ? 'border-brand bg-brand text-white' : 'border-border bg-surface text-muted hover:text-fg')}>{v}</button>
                ))}
              </div>
            </Field>
          </div>

          <TextArea label={t('Notes (optional)')} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('How did it go? Anything to remember?')} maxLength={1000} />

          <Field label={t('Colour on the calendar')}>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setColor(undefined)} aria-pressed={!color} className={cx('h-8 rounded-full border px-3 text-xs font-semibold', !color ? 'border-fg' : 'border-border text-muted')}>{t('Auto')}</button>
              {CALENDAR_COLORS.map((c) => (
                <button key={c} type="button" onClick={() => setColor(c)} aria-label={t('Colour {c}', { c })} aria-pressed={color === c} className={cx('h-8 w-8 rounded-full border-2 transition', color === c ? 'scale-110 border-fg' : 'border-transparent')} style={{ background: c }} />
              ))}
            </div>
          </Field>

          <div className="rounded-2xl border border-border bg-bg p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm font-semibold"><Icon name="Repeat" className="h-4 w-4 text-brand" />{t('Repeat')}</p>
              <Segmented size="sm" label={t('Repeat')} value={repeat} onChange={setRepeat} options={[{ value: 'none', label: t('Never') }, { value: 'daily', label: t('Daily') }, { value: 'weekly', label: t('Weekly') }, { value: 'monthly', label: t('Monthly') }]} />
            </div>
            {repeat !== 'none' && (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {t('Every')}
                  <NumberInput value={every} onChange={(v) => setEvery(Math.max(1, Math.round(v ?? 1)))} min={1} max={30} className="w-20" />
                  {repeat === 'daily' ? t('day(s)') : repeat === 'weekly' ? t('week(s)') : t('month(s)')}
                </div>
                {repeat === 'weekly' && (
                  <div className="flex gap-1.5" role="group" aria-label={t('Days of the week')}>
                    {[0, 1, 2, 3, 4, 5, 6].map((i) => {
                      const on = (byWeekday.length ? byWeekday : [weekday(date)]).includes(i);
                      return <button key={i} type="button" aria-label={weekdayName(i, 'long')} aria-pressed={on} onClick={() => { const cur = byWeekday.length ? byWeekday : [weekday(date)]; setByWeekday(on ? cur.filter((x) => x !== i) : [...cur, i]); }} className={cx('h-9 w-9 rounded-full text-xs font-bold', on ? 'bg-brand text-white' : 'bg-surface text-muted ring-1 ring-border')}>{weekdayName(i, 'narrow')}</button>;
                    })}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Segmented size="sm" label={t('Ends')} value={ends} onChange={setEnds} options={[{ value: 'never', label: t('No end') }, { value: 'until', label: t('On date') }, { value: 'count', label: t('After') }]} />
                  {ends === 'until' && <input type="date" className="input w-auto" value={until} min={date} onChange={(e) => setUntil(e.target.value)} aria-label={t('End date')} />}
                  {ends === 'count' && <span className="flex items-center gap-2"><NumberInput value={count} onChange={(v) => setCount(Math.max(1, Math.round(v ?? 1)))} min={1} max={365} className="w-20" /> {t('times')}</span>}
                </div>
                <p className="text-xs text-subtle">{describeRecurrence(recurrence)}</p>
              </div>
            )}
          </div>

          {startTime && <Toggle checked={reminder} onChange={setReminder} label={t('Remind me before it starts')} description={t('While FoundyFit is open, {n} minutes before.', { n: settings.notifications.reminderLeadMin })} />}
          {canComplete && <Toggle checked={markDone} onChange={setMarkDone} label={t('I already did this')} description={t('Marks it complete and earns XP right away.')} />}
        </form>
      </Modal>
      <ConfirmDialog
        open={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        title={isSeries ? t('Delete recurring activity?') : t('Delete activity?')}
        confirmLabel={isSeries ? t('Delete whole series') : t('Delete')}
        body={isSeries ? (
          <div className="space-y-3">
            <p>{t('This activity repeats. You can remove just this occurrence, this and future ones, or the whole series. XP you already earned is kept.')}</p>
            {occurrenceDate && (
              <div className="flex flex-col gap-2">
                <Button variant="secondary" onClick={async () => { await skipOccurrence(activity!.id, occurrenceDate); setConfirm(null); onClose(); }}>{t('Only {date}', { date: formatDate(occurrenceDate) })}</Button>
                <Button variant="secondary" onClick={async () => { await endSeriesFrom(activity!.id, occurrenceDate); setConfirm(null); onClose(); }}>{t('This and future occurrences')}</Button>
              </div>
            )}
          </div>
        ) : <p>{t('“{name}” will be removed from your calendar. XP you already earned is kept.', { name: activity?.name ?? '' })}</p>}
        onConfirm={async () => { await deleteActivity(activity!.id); onClose(); }}
      />
    </>
  );
}

/** Global quick-log modal driven by the UI store. */
export function QuickLog() {
  const preset = useUi((s) => s.quickLog);
  const close = useUi((s) => s.closeQuickLog);
  return <ActivityForm open={!!preset} onClose={close} preset={{ date: preset?.date, category: preset?.category as ActivityCategory | undefined }} />;
}
