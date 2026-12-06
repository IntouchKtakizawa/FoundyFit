import { useMemo, useRef, useState } from 'react';
import { Button, Modal, Badge } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { readHealthExport, type HealthWorkout } from '@/lib/appleHealth';
import { importHealthWorkouts } from '@/services/actions';
import { categoryMeta } from '@/domain/catalog/activities';
import { formatDate, formatDuration, todayKey, addDays } from '@/lib/date';
import { t } from '@/i18n';
import { useUi } from '@/store/ui';

/** Imports workouts from the iPhone Health app's "Export All Health Data" file. */
export function AppleHealthImport() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [found, setFound] = useState(0);
  const [list, setList] = useState<HealthWorkout[] | null>(null);
  const [error, setError] = useState('');
  const [since, setSince] = useState(addDays(todayKey(), -365));
  const [busy, setBusy] = useState(false);
  const [howOpen, setHowOpen] = useState(false);

  async function onFile(f?: File) {
    if (!f) return;
    setError(''); setReading(true); setFound(0);
    try {
      const ws = await readHealthExport(f, setFound);
      if (!ws.length) setError(t('No workouts were found in that file.'));
      else { setList(ws); setSince(ws[0].date > addDays(todayKey(), -365) ? ws[0].date : addDays(todayKey(), -365)); }
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      setError(code === 'no-export-xml' ? t('That zip doesn’t contain export.xml from Apple Health.')
        : code === 'not-zip' ? t('That file couldn’t be read as a zip archive.')
          : typeof DecompressionStream === 'undefined' ? t('This browser can’t unzip files. Unzip export.zip and choose export.xml instead.')
            : t('That file couldn’t be read. Choose export.zip or export.xml from Apple Health.'));
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const selected = useMemo(() => (list ?? []).filter((w) => w.date >= since), [list, since]);
  const byCat = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of selected) m.set(w.category, (m.get(w.category) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [selected]);

  return (
    <div>
      <input ref={fileRef} type="file" accept=".zip,.xml,application/zip,text/xml,application/xml" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} aria-label={t('Apple Health export file')} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="primary" icon="Upload" loading={reading} onClick={() => fileRef.current?.click()}>{t('Import Apple Health export')}</Button>
        <Button size="sm" variant="ghost" icon="CircleHelp" onClick={() => setHowOpen(true)}>{t('How to export')}</Button>
      </div>
      {reading && <p className="mt-2 text-xs text-muted" aria-live="polite">{t('Reading on this device… {n} workouts found', { n: found })}</p>}
      {error && <p className="mt-2 text-xs font-semibold text-danger" role="alert">{error}</p>}

      <Modal open={howOpen} onClose={() => setHowOpen(false)} title={t('Export from Apple Health')} size="sm">
        <ol className="list-decimal space-y-2 pl-5 text-sm text-muted">
          <li>{t('On your iPhone, open the Health app.')}</li>
          <li>{t('Tap your profile picture, then “Export All Health Data”.')}</li>
          <li>{t('Save or AirDrop export.zip to the device you use FoundyFit on.')}</li>
          <li>{t('Choose “Import Apple Health export” here and pick the file.')}</li>
        </ol>
        <p className="mt-3 text-xs text-subtle">{t('The file is read only on this device. Only workouts are imported; other health records are ignored.')}</p>
      </Modal>

      <Modal open={!!list} onClose={() => setList(null)} title={t('Import {n} workouts?', { n: selected.length })} size="md" footer={
        <>
          <Button onClick={() => setList(null)}>{t('Cancel')}</Button>
          <Button variant="primary" icon="Check" loading={busy} disabled={!selected.length} onClick={async () => {
            setBusy(true);
            try {
              const res = await importHealthWorkouts(selected);
              useUi.getState().toast({ title: t('{n} workouts imported', { n: res.added }), body: res.skipped ? t('{n} were already in FoundyFit.', { n: res.skipped }) : undefined, tone: 'success', icon: 'Watch' });
              setList(null);
            } finally { setBusy(false); }
          }}>{t('Import')}</Button>
        </>
      }>
        {list && (
          <div className="space-y-4 text-sm">
            <p className="text-muted">{t('Found {n} workouts from {from} to {to}.', { n: list.length, from: formatDate(list[0].date, { month: 'short', day: 'numeric', year: 'numeric' }), to: formatDate(list[list.length - 1].date, { month: 'short', day: 'numeric', year: 'numeric' }) })}</p>
            <label className="flex flex-wrap items-center gap-2">
              <span className="label mb-0">{t('Import workouts since')}</span>
              <input type="date" className="input w-auto" value={since} max={todayKey()} onChange={(e) => e.target.value && setSince(e.target.value)} />
            </label>
            <div className="flex flex-wrap gap-2">
              {byCat.map(([c, n]) => <Badge key={c} color={categoryMeta(c as never).color}><Icon name={categoryMeta(c as never).icon} className="h-3 w-3" />{t(categoryMeta(c as never).label)} · {n}</Badge>)}
            </div>
            <ul className="max-h-48 space-y-1 overflow-y-auto rounded-xl bg-sunken p-2 text-xs">
              {selected.slice(-8).reverse().map((w) => <li key={w.id} className="flex justify-between gap-2"><span className="truncate">{w.name}</span><span className="shrink-0 text-subtle">{formatDate(w.date)} · {formatDuration(w.durationMin)}</span></li>)}
            </ul>
            <p className="text-xs text-subtle">{t('Imported workouts appear in your calendar, history and reports and count toward achievements and challenges. They don’t earn per-activity XP. Importing the same file again won’t create duplicates.')}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
