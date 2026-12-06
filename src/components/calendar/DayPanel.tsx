import { useEffect, useState } from 'react';
import { t } from '@/i18n';
import { Link } from 'react-router-dom';
import type { Occurrence, WellnessEntry } from '@/domain/types';
import { Button, EmptyState } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { OccurrenceRow } from './OccurrenceRow';
import { saveCheckin, type CheckinInput } from '@/services/actions';
import { useUi } from '@/store/ui';
import { formatDate, formatDuration, relativeDay, type DateKey } from '@/lib/date';
import type { Units } from '@/lib/units';

const MOOD = ['😞', '😕', '😐', '🙂', '😄'];
const ENERGY = ['🪫', '😴', '🙂', '⚡', '🚀'];

export function DayPanel({ date, today, occurrences, wellness, units, onEdit, filtered }: {
  date: DateKey; today: DateKey; occurrences: Occurrence[]; wellness?: WellnessEntry; units: Units; onEdit: (o: Occurrence) => void; filtered: boolean;
}) {
  const [note, setNote] = useState(wellness?.notes ?? '');
  const [saving, setSaving] = useState(false);
  useEffect(() => setNote(wellness?.notes ?? ''), [date, wellness?.notes]);

  const done = occurrences.filter((o) => o.completed);
  const minutes = done.filter((o) => o.activity.category !== 'rest').reduce((s, o) => s + o.activity.durationMin, 0);
  const activityNotes = occurrences.filter((o) => o.activity.notes?.trim());
  const dirty = note.trim() !== (wellness?.notes ?? '').trim();

  async function saveNote() {
    setSaving(true);
    try {
      const base: CheckinInput = wellness
        ? (({ id: _id, createdAt: _c, updatedAt: _u, schemaVersion: _s, ...rest }) => rest)(wellness)
        : { date };
      await saveCheckin({ ...base, date, notes: note.trim() || undefined });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card card-pad" aria-label={t('Details for {date}', { date: formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' }) })}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">{t(relativeDay(date, today))}</p>
          <h2 className="text-lg font-bold">{formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
          <p className="mt-0.5 text-xs text-subtle">
            {occurrences.length
              ? (minutes ? t('{done} of {total} done · {time} active', { done: done.length, total: occurrences.length, time: formatDuration(minutes) }) : t('{done} of {total} done', { done: done.length, total: occurrences.length }))
              : t('Nothing planned')}
          </p>
        </div>
        <Button size="sm" variant="primary" icon="Plus" onClick={() => useUi.getState().openQuickLog({ date })}>{t('Add')}</Button>
      </div>

      <div className="mt-4 space-y-2">
        {occurrences.map((o) => <OccurrenceRow key={o.key} occ={o} today={today} units={units} onEdit={onEdit} />)}
        {!occurrences.length && (
          <EmptyState
            icon="CalendarPlus"
            title={filtered ? t('Nothing matches your filters') : date < today ? t('A quiet day') : t('Free day')}
            body={filtered ? t('Clear the filters to see everything on this day.') : date <= today ? t('Log something you did, or enjoy the rest. Both count.') : t('Plan an activity, or leave it open. Rest days are part of the plan.')}
          />
        )}
      </div>

      <div className="mt-5 border-t border-border pt-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><Icon name="HeartPulse" className="h-4 w-4 text-brand" />{t('Check-in')}</h3>
          <Link to={`/wellness?date=${date}`} className="text-xs font-semibold text-brand hover:underline">{wellness ? t('Edit') : t('Check in')}</Link>
        </div>
        {wellness ? (
          <div className="flex flex-wrap gap-2 text-xs">
            {wellness.isRestDay && <Chip icon="BedDouble">{t('Rest day')}</Chip>}
            {wellness.sleepHours !== undefined && <Chip icon="Moon">{t('{n} h sleep', { n: wellness.sleepHours })}</Chip>}
            {wellness.mood !== undefined && <Chip>{MOOD[wellness.mood - 1]} {t('Mood {n}/5', { n: wellness.mood })}</Chip>}
            {wellness.energy !== undefined && <Chip>{ENERGY[wellness.energy - 1]} {t('Energy {n}/5', { n: wellness.energy })}</Chip>}
            {wellness.hydrationGlasses !== undefined && <Chip icon="GlassWater">{t('{n} glasses', { n: wellness.hydrationGlasses })}</Chip>}
            {wellness.restingHr !== undefined && <Chip icon="Heart">{t('{n} bpm', { n: wellness.restingHr })}</Chip>}
          </div>
        ) : (
          <p className="text-xs text-subtle">{t('No check-in for this day.')}</p>
        )}
      </div>

      <div className="mt-5 border-t border-border pt-4">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><Icon name="StickyNote" className="h-4 w-4 text-brand" />{t('Notes')}</h3>
        {activityNotes.length > 0 && (
          <ul className="mb-3 space-y-1.5">
            {activityNotes.map((o) => (
              <li key={o.key} className="rounded-lg bg-sunken px-3 py-2 text-xs">
                <span className="font-semibold">{o.activity.name}:</span> <span className="text-muted">{o.activity.notes}</span>
              </li>
            ))}
          </ul>
        )}
        <label htmlFor={`day-note-${date}`} className="label">{t('Day note')}</label>
        <textarea
          id={`day-note-${date}`} rows={3} className="input resize-y" value={note} maxLength={1000}
          placeholder={t('Anything worth remembering about this day?')} onChange={(e) => setNote(e.target.value)}
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-[11px] text-subtle">{t("Day notes are saved with that day's check-in.")}</p>
          <Button size="sm" variant="secondary" icon="Check" disabled={!dirty} loading={saving} onClick={saveNote}>{t('Save note')}</Button>
        </div>
      </div>
    </section>
  );
}

function Chip({ children, icon }: { children: React.ReactNode; icon?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-sunken px-2.5 py-1 font-medium text-muted">
      {icon && <Icon name={icon} className="h-3.5 w-3.5" />}
      {children}
    </span>
  );
}
