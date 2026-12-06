import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { ActivityCategory, GoalId, NotificationCategory, UserSettings, WidgetId } from '@/domain/types';
import { AVATARS, CATEGORIES, GOALS } from '@/domain/catalog/activities';
import { DEFAULT_WIDGETS } from '@/domain/defaults';
import { Card, CardHeader, PageHeader, Button, ConfirmDialog, Modal, Badge, cx } from '@/components/ui/primitives';
import { Segmented, Select, Toggle, ChipGroup, TextInput } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { WIDGET_META } from '@/components/dashboard/widgets';
import { useProfile, useSettings } from '@/hooks/useData';
import { markExported, saveProfile, saveSettings } from '@/services/actions';
import { browserNotificationsSupported, requestBrowserPermission } from '@/services/notify';
import { syncProgress } from '@/services/engine';
import { downloadText, exportActivitiesCsv, exportBackup, exportWellnessCsv, exportWorkoutsCsv, importBackup, resetAllData, validateBackup, type BackupFile } from '@/data/backup';
import { APP_VERSION, RELEASE_NAME } from '@/lib/version';
import { formatDateTime, todayKey } from '@/lib/date';
import { useUi } from '@/store/ui';
import { t, LANGUAGES } from '@/i18n';
import { CalendarExportButton } from '@/components/integrations/CalendarExport';
import { AppleHealthImport } from '@/components/integrations/AppleHealthImport';

const SECTIONS = [
  ['profile', 'Profile', 'User'], ['appearance', 'Appearance', 'Palette'], ['region', 'Language & units', 'Languages'], ['notifications', 'Notifications', 'Bell'],
  ['accessibility', 'Accessibility', 'Accessibility'], ['dashboard', 'Dashboard', 'LayoutDashboard'], ['data', 'Your data', 'Database'], ['privacy', 'Privacy', 'ShieldCheck'],
  ['integrations', 'Devices & cloud', 'Watch'], ['about', 'About', 'Info'],
] as const;

const NOTIF_LABELS: Record<NotificationCategory, string> = {
  activity: 'Upcoming planned activities', workout: 'Workout reminders', challenge: 'Challenge reminders', achievement: 'Achievement unlocks',
  level: 'Level-ups', reward: 'Rewards & coins', report: 'Weekly report available', recovery: 'Recovery reminders',
};

const LOCALES = [
  ['system', 'Match device'], ['en-US', 'English (United States)'], ['en-GB', 'English (United Kingdom)'], ['en-AU', 'English (Australia)'],
  ['ja-JP', '日本語 (日本)'], ['th-TH', 'ไทย (ประเทศไทย)'], ['de-DE', 'Deutsch'], ['fr-FR', 'Français'], ['es-ES', 'Español'],
] as const;

export default function Settings() {
  const settings = useSettings();
  const profile = useProfile();
  const loc = useLocation();
  useEffect(() => {
    const id = loc.hash.replace('#', '') || new URLSearchParams(loc.search).get('section');
    if (id) setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  }, [loc.hash, loc.search]);
  const set = (patch: Partial<UserSettings>) => saveSettings(patch);
  const setN = (patch: Partial<UserSettings['notifications']>) => saveSettings({ notifications: { ...settings.notifications, ...patch } });
  const setA = (patch: Partial<UserSettings['accessibility']>) => saveSettings({ accessibility: { ...settings.accessibility, ...patch } });

  return (
    <div className="lg:grid lg:grid-cols-[200px_1fr] lg:gap-8">
      <nav className="sticky top-20 hidden h-fit space-y-0.5 lg:block" aria-label={t('Settings sections')}>
        {SECTIONS.map(([id, label, icon]) => (
          <a key={id} href={`#/settings?section=${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); }} className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-sunken hover:text-fg">
            <Icon name={icon} className="h-4 w-4" />{t(label)}
          </a>
        ))}
      </nav>
      <div className="min-w-0 space-y-5">
        <PageHeader title={t('Settings')} subtitle={t('Everything is stored privately on this device.')} />

        <Section id="profile" title={t('Profile')} icon="User">
          <ProfileEditor key={profile?.updatedAt ?? 0} />
        </Section>

        <Section id="appearance" title={t('Appearance')} icon="Palette">
          <Row label={t('Theme')} hint={t('Match device follows your system\'s light or dark mode.')}>
            <Segmented label={t('Theme')} value={settings.theme} onChange={(v) => set({ theme: v })} options={[{ value: 'light', label: 'Light', icon: 'Sun' }, { value: 'dark', label: 'Dark', icon: 'Moon' }, { value: 'system', label: 'Auto', icon: 'Smartphone' }]} />
          </Row>
          <Row label={t('Dashboard theme')} hint={t('Unlock more themes in the Rewards shop.')}>
            <a href="#/rewards" className="text-sm font-semibold text-brand">{t('Choose in Rewards')}</a>
          </Row>
        </Section>

        <Section id="region" title={t('Language & units')} icon="Languages">
          <Row label={t('Language')} hint={t('Interface language. Japanese and Thai are fully supported.')}>
            <Select label={<span className="sr-only">{t('Language')}</span>} value={settings.language ?? 'system'} onChange={(e) => set({ language: e.target.value as UserSettings['language'] })} className="w-52">
              <option value="system">{t('Match device')}</option>
              {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </Select>
          </Row>
          <Row label={t('Measurement units')}><Segmented label={t('Units')} value={settings.units} onChange={(v) => set({ units: v })} options={[{ value: 'metric', label: 'kg · km' }, { value: 'imperial', label: 'lb · mi' }]} /></Row>
          <Row label={t('Week starts on')}><Segmented label={t('Week start')} value={String(settings.weekStartsOn) as '0' | '1'} onChange={(v) => set({ weekStartsOn: Number(v) as 0 | 1 })} options={[{ value: '1', label: 'Monday' }, { value: '0', label: 'Sunday' }]} /></Row>
          <Row label={t('Date & time format')} hint={t('How dates, times and numbers are written. “Match language” follows the language above.')}>
            <Select label={<span className="sr-only">{t('Date and time format')}</span>} value={settings.locale} onChange={(e) => set({ locale: e.target.value })} className="w-60">
              {LOCALES.map(([v, l]) => <option key={v} value={v}>{v === 'system' ? t('Match language') : l}</option>)}
            </Select>
          </Row>
        </Section>

        <Section id="notifications" title={t('Notifications')} icon="Bell">
          <Toggle checked={settings.notifications.enabled} onChange={(v) => setN({ enabled: v })} label={t('Notifications')} description={t('In-app notifications in the bell menu.')} />
          <NotificationPermission enabled={settings.notifications.browser} onChange={(v) => setN({ browser: v })} />
          <div className={cx('mt-2 space-y-1', !settings.notifications.enabled && 'pointer-events-none opacity-50')}>
            <p className="eyebrow mt-3">{t('Categories')}</p>
            <div className="grid gap-x-6 sm:grid-cols-2">
              {(Object.keys(NOTIF_LABELS) as NotificationCategory[]).map((c) => (
                <Toggle key={c} checked={settings.notifications.categories[c]} onChange={(v) => setN({ categories: { ...settings.notifications.categories, [c]: v } })} label={t(NOTIF_LABELS[c])} />
              ))}
            </div>
            <p className="eyebrow mt-4">{t('Timing')}</p>
            <Toggle checked={settings.notifications.quietHours.enabled} onChange={(v) => setN({ quietHours: { ...settings.notifications.quietHours, enabled: v } })} label={t('Quiet hours')} description={t('No system notifications during these hours. They still appear in the bell.')} />
            {settings.notifications.quietHours.enabled && (
              <div className="flex items-center gap-2 pb-2 text-sm">
                <input type="time" className="input w-32" value={settings.notifications.quietHours.start} onChange={(e) => setN({ quietHours: { ...settings.notifications.quietHours, start: e.target.value } })} aria-label={t('Quiet hours start')} />
                <span className="text-subtle">{t('to')}</span>
                <input type="time" className="input w-32" value={settings.notifications.quietHours.end} onChange={(e) => setN({ quietHours: { ...settings.notifications.quietHours, end: e.target.value } })} aria-label={t('Quiet hours end')} />
              </div>
            )}
            <Row label={t('Remind me before planned activities')}>
              <Select label={<span className="sr-only">{t('Reminder lead time')}</span>} value={String(settings.notifications.reminderLeadMin)} onChange={(e) => setN({ reminderLeadMin: Number(e.target.value) })} className="w-36">
                {[5, 10, 15, 30, 60].map((m) => <option key={m} value={m}>{t('{n} minutes', { n: m })}</option>)}
              </Select>
            </Row>
            <Toggle checked={settings.notifications.dailyReminder.enabled} onChange={(v) => setN({ dailyReminder: { ...settings.notifications.dailyReminder, enabled: v } })} label={t('Daily movement reminder')} description={t('Only if you haven\'t logged anything that day.')} />
            {settings.notifications.dailyReminder.enabled && <input type="time" className="input w-32" value={settings.notifications.dailyReminder.time} onChange={(e) => setN({ dailyReminder: { ...settings.notifications.dailyReminder, time: e.target.value } })} aria-label={t('Daily reminder time')} />}
          </div>
          <div className="mt-4 rounded-2xl border border-border bg-bg p-4">
            <p className="flex items-center gap-2 text-sm font-semibold"><Icon name="CalendarRange" className="h-4 w-4 text-brand" />{t('Reminders when FoundyFit is closed')}</p>
            <p className="mt-1 text-xs text-muted">{t('Browsers can only show reminders while FoundyFit is open. To get reminders any time, add your planned activities to the calendar app on your phone or computer. Each one includes an alarm at your reminder time.')}</p>
            <div className="mt-3"><CalendarExportButton /></div>
            <p className="mt-2 text-[11px] text-subtle">{t('Export again after you change your plans. Re-importing updates the same events instead of duplicating them in most calendar apps.')}</p>
          </div>
        </Section>

        <Section id="accessibility" title={t('Accessibility')} icon="Accessibility">
          <Row label={t('Motion')} hint={t('Reduce animations and the mascot\'s movement.')}>
            <Segmented label={t('Motion')} value={settings.accessibility.motion} onChange={(v) => setA({ motion: v })} options={[{ value: 'system', label: 'Auto' }, { value: 'reduced', label: 'Reduced' }, { value: 'full', label: 'Full' }]} />
          </Row>
          <Row label={t('Text size')}><Segmented label={t('Text size')} value={settings.accessibility.fontScale} onChange={(v) => setA({ fontScale: v })} options={[{ value: 'sm', label: 'Small' }, { value: 'md', label: 'Default' }, { value: 'lg', label: 'Large' }]} /></Row>
          <Toggle checked={settings.accessibility.highContrast} onChange={(v) => setA({ highContrast: v })} label={t('Higher contrast')} description={t('Stronger borders and secondary text.')} />
        </Section>

        <Section id="dashboard" title={t('Dashboard')} icon="LayoutDashboard">
          <p className="mb-3 text-sm text-muted">{t('Show or hide widgets here. Reorder them with “Customise” on the Overview.')}</p>
          <div className="grid gap-x-6 sm:grid-cols-2">
            {DEFAULT_WIDGETS.map((w: WidgetId) => (
              <Toggle key={w} checked={!settings.dashboard.hidden.includes(w)} label={t(WIDGET_META[w].title)}
                onChange={(v) => set({ dashboard: { ...settings.dashboard, hidden: v ? settings.dashboard.hidden.filter((h) => h !== w) : [...settings.dashboard.hidden, w] } })} />
            ))}
          </div>
          <Button size="sm" variant="ghost" icon="RotateCcw" className="mt-3" onClick={() => set({ dashboard: { order: [...DEFAULT_WIDGETS], hidden: [] } })}>{t('Restore default layout')}</Button>
        </Section>

        <Section id="data" title={t('Your data')} icon="Database">
          <DataPanel lastExportAt={settings.lastExportAt} />
        </Section>

        <Section id="privacy" title={t('Privacy')} icon="ShieldCheck">
          <ul className="space-y-2 text-sm text-muted">
            <li className="flex gap-2"><Icon name="Check" className="mt-0.5 h-4 w-4 shrink-0 text-go" />{t('All data lives in your browser\'s IndexedDB on this device. Nothing is uploaded, and there are no accounts, ads or trackers.')}</li>
            <li className="flex gap-2"><Icon name="Check" className="mt-0.5 h-4 w-4 shrink-0 text-go" />{t('Wellness information (sleep, mood, heart rate) is private to you and never ranked or scored.')}</li>
            <li className="flex gap-2"><Icon name="Check" className="mt-0.5 h-4 w-4 shrink-0 text-go" />{t('Clearing your browser\'s site data deletes FoundyFit data. Export a backup regularly to keep a copy.')}</li>
            <li className="flex gap-2"><Icon name="Info" className="mt-0.5 h-4 w-4 shrink-0 text-subtle" />{t('FoundyFit is not a medical device and does not provide medical advice or diagnoses.')}</li>
          </ul>
        </Section>

        <Section id="integrations" title={t('Devices & cloud')} icon="Watch">
          <div className="space-y-3 text-sm">
            <div className="rounded-xl border border-border p-3">
              <p className="flex items-center gap-2 font-semibold"><Icon name="Watch" className="h-4 w-4" />{t('Apple Health & Apple Watch')}</p>
              <p className="mt-1 text-muted">{t('Import workouts recorded by your iPhone or Apple Watch from the Health app’s export file. It’s read only on this device.')}</p>
              <div className="mt-3"><AppleHealthImport /></div>
              <p className="mt-2 text-[11px] text-subtle">{t('Live, automatic syncing needs a native Apple app with HealthKit permission, which a web app can’t have. Re-import any time to bring in new workouts.')}</p>
            </div>
            <div className="rounded-xl border border-border p-3">
              <p className="flex items-center gap-2 font-semibold"><Icon name="Users" className="h-4 w-4" />{t('Family groups & sync')}{' '}<Badge>{t('Planned for 2.0')}</Badge></p>
              <p className="mt-1 text-muted">{t('Google sign-in, cross-device sync and private family groups are planned. Your local data will be migrated when you opt in. Cloud sync is not active today.')}</p>
            </div>
          </div>
        </Section>

        <Section id="about" title={t('About')} icon="Info">
          <div className="flex items-center gap-4">
            <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" className="h-16 w-16 rounded-2xl" />
            <div>
              <p className="font-display text-xl font-extrabold">FoundyFit <span className="text-subtle">v{APP_VERSION}</span></p>
              <p className="text-sm text-muted">{RELEASE_NAME}</p>
              <p className="mt-1 text-xs text-subtle">{t('Get active. Level up. Together.')}</p>
            </div>
          </div>
          <p className="mt-4 text-sm text-muted"><b className="text-fg">DevFoundy</b>{' '}{t('builds friendly, privacy-first tools for learning and wellbeing. FoundyFit is designed around sustainable habits: it rewards showing up, variety and rest, and never shames breaks or body measurements.')}</p>
        </Section>
      </div>
    </div>
  );
}

function Section({ id, title, icon, children }: { id: string; title: string; icon: string; children: React.ReactNode }) {
  return <Card className="card-pad scroll-mt-20" id={id}><CardHeader title={title} icon={icon} />{children}</Card>;
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 py-3 last:border-0">
      <div className="min-w-0"><p className="text-sm font-medium">{label}</p>{hint && <p className="text-xs text-subtle">{hint}</p>}</div>
      {children}
    </div>
  );
}

function ProfileEditor() {
  const profile = useProfile();
  const [name, setName] = useState(profile?.displayName ?? '');
  const [avatar, setAvatar] = useState(profile?.avatar ?? 'fox');
  const [acts, setActs] = useState<ActivityCategory[]>(profile?.preferredActivities ?? []);
  const [goals, setGoals] = useState<GoalId[]>(profile?.goals ?? []);
  const dirty = !!profile && (name !== profile.displayName || avatar !== profile.avatar || acts.join() !== profile.preferredActivities.join() || goals.join() !== profile.goals.join());
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <Avatar id={avatar} frame={profile?.frameId} size={56} />
        <TextInput label={t('Display name')} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="flex-1" />
      </div>
      <div>
        <p className="label">{t('Avatar')}</p>
        <div className="flex flex-wrap gap-2">
          {AVATARS.map((a) => <button key={a.id} type="button" onClick={() => setAvatar(a.id)} aria-pressed={avatar === a.id} aria-label={a.id} className={cx('grid h-11 w-11 place-items-center rounded-xl text-xl', avatar === a.id ? 'ring-[3px] ring-brand' : 'ring-1 ring-border')} style={{ background: a.bg }}>{a.emoji}</button>)}
        </div>
      </div>
      <div><p className="label">{t('Favourite activities')}</p><ChipGroup label={t('Favourite activities')} value={acts} onChange={setActs} options={CATEGORIES.filter((c) => c.id !== 'rest' && c.id !== 'other').map((c) => ({ value: c.id, label: c.label, icon: c.icon, color: c.color }))} /></div>
      <div><p className="label">{t('Wellness goals')}</p><ChipGroup label={t('Goals')} value={goals} onChange={setGoals} options={GOALS.map((g) => ({ value: g.id, label: g.label, icon: g.icon }))} /></div>
      <div className="flex justify-end gap-2">
        <Button variant="primary" disabled={!dirty || !name.trim()} onClick={async () => { await saveProfile({ displayName: name.trim(), avatar, preferredActivities: acts, goals }); useUi.getState().toast({ title: t('Profile saved'), tone: 'success', icon: 'Check' }); }}>{t('Save profile')}</Button>
      </div>
    </div>
  );
}

function NotificationPermission({ enabled, onChange }: { enabled: boolean; onChange: (v: boolean) => void }) {
  const [perm, setPerm] = useState<string>(browserNotificationsSupported() ? Notification.permission : 'unsupported');
  const desc = perm === 'unsupported' ? 'This browser does not support system notifications. On iPhone, add FoundyFit to your Home Screen first.'
    : perm === 'denied' ? 'Blocked in your browser settings. Allow notifications for this site to turn this on.'
      : 'Shows reminders as system notifications while FoundyFit is open.';
  return (
    <Toggle checked={enabled && perm === 'granted'} disabled={perm === 'unsupported' || perm === 'denied'} label={t('System notifications')} description={desc}
      onChange={async (v) => {
        if (!v) return onChange(false);
        const p = await requestBrowserPermission();
        setPerm(p);
        onChange(p === 'granted');
      }} />
  );
}

function DataPanel({ lastExportAt }: { lastExportAt?: number }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ backup: BackupFile; counts: Record<string, number>; warnings: string[] } | null>(null);
  const [error, setError] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const toast = useUi.getState().toast;
  const today = todayKey();

  async function exportJson() {
    const b = await exportBackup(APP_VERSION);
    downloadText(`foundyfit-backup-${today}.json`, JSON.stringify(b, null, 2));
    await markExported();
    toast({ title: t('Backup downloaded'), body: t('Keep it somewhere safe.'), tone: 'success', icon: 'Download' });
  }

  async function onFile(f: File | undefined) {
    setError('');
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) { setError(t('That file is too large to be a FoundyFit backup.')); return; }
    try {
      const res = validateBackup(JSON.parse(await f.text()));
      if (!res.ok) setError(t(res.error)); else setPending(res);
    } catch {
      setError(t('That file is not valid JSON.'));
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-border p-4">
          <p className="flex items-center gap-2 font-semibold"><Icon name="Download" className="h-4 w-4 text-brand" />{t('Export & back up')}</p>
          <p className="mt-1 text-xs text-subtle">{lastExportAt ? t('Last backup {when}', { when: formatDateTime(lastExportAt) }) : t('No backup yet. We recommend one every few weeks.')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="primary" icon="FileJson" onClick={exportJson}>{t('Full backup (JSON)')}</Button>
            <Button size="sm" icon="FileSpreadsheet" onClick={async () => downloadText(`foundyfit-activities-${today}.csv`, await exportActivitiesCsv(), 'text/csv')}>{t('Activities CSV')}</Button>
            <Button size="sm" icon="FileSpreadsheet" onClick={async () => downloadText(`foundyfit-wellness-${today}.csv`, await exportWellnessCsv(), 'text/csv')}>{t('Wellness CSV')}</Button>
            <Button size="sm" icon="FileSpreadsheet" onClick={async () => downloadText(`foundyfit-workouts-${today}.csv`, await exportWorkoutsCsv(), 'text/csv')}>{t('Workouts CSV')}</Button>
          </div>
        </div>
        <div className="rounded-2xl border border-border p-4">
          <p className="flex items-center gap-2 font-semibold"><Icon name="Upload" className="h-4 w-4 text-brand" />{t('Import a backup')}</p>
          <p className="mt-1 text-xs text-subtle">{t('Restores a FoundyFit JSON backup. You\'ll see what\'s inside before anything changes.')}</p>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" id="import-file" onChange={(e) => onFile(e.target.files?.[0])} />
          <Button size="sm" className="mt-3" icon="Upload" onClick={() => fileRef.current?.click()}>{t('Choose file…')}</Button>
          {error && <p className="mt-2 text-xs font-semibold text-danger" role="alert">{error}</p>}
        </div>
      </div>
      <div className="rounded-2xl border border-danger/30 bg-danger/5 p-4">
        <p className="flex items-center gap-2 font-semibold text-danger"><Icon name="Trash2" className="h-4 w-4" />{t('Reset FoundyFit')}</p>
        <p className="mt-1 text-xs text-muted">{t('Permanently deletes all activities, workouts, check-ins, rewards and settings on this device. This can\'t be undone unless you have a backup.')}</p>
        <Button size="sm" variant="danger" className="mt-3" onClick={() => setResetOpen(true)}>{t('Reset all data…')}</Button>
      </div>

      <Modal open={!!pending} onClose={() => setPending(null)} title={t('Import this backup?')} size="md" footer={
        <>
          <Button onClick={() => setPending(null)}>{t('Cancel')}</Button>
          <Button variant="danger" icon="Upload" onClick={async () => {
            if (!pending) return;
            await importBackup(pending.backup);
            setPending(null);
            await syncProgress({ quiet: true });
            toast({ title: t('Backup restored'), tone: 'success', icon: 'Check' });
          }}>{t('Replace my data')}</Button>
        </>
      }>
        {pending && (
          <div className="space-y-3 text-sm">
            <p className="text-muted">{t('Made with FoundyFit {version}.', { version: pending.backup.appVersion })}{pending.backup.exportedAt ? ` ${t('Exported {when}.', { when: new Date(pending.backup.exportedAt).toLocaleString() })}` : ''} <b className="text-fg">{t('Importing replaces everything currently on this device.')}</b></p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {Object.entries(pending.counts).filter(([, n]) => n > 0).map(([k, n]) => <div key={k} className="flex justify-between rounded-lg bg-sunken px-3 py-1.5"><span className="capitalize">{t(k)}</span><b>{n}</b></div>)}
            </div>
            {pending.warnings.length > 0 && <ul className="list-disc space-y-1 pl-5 text-xs text-warn">{pending.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
            <p className="text-xs text-subtle">{t('Tip: export a backup of your current data first if you might want it later.')}</p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={resetOpen} onClose={() => setResetOpen(false)} title={t('Delete all FoundyFit data?')} confirmLabel={t('Delete everything')} requireText="DELETE"
        body={<p>{t('This permanently removes everything stored by FoundyFit on this device and restarts onboarding. Consider exporting a backup first.')}</p>}
        onConfirm={async () => {
          await resetAllData();
          ['foundyfit:theme', 'foundyfit:dashTheme', 'foundyfit:motion', 'foundyfit:fontScale', 'foundyfit:contrast'].forEach((k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } });
          window.location.hash = '#/';
          window.location.reload();
        }}
      />
    </div>
  );
}
