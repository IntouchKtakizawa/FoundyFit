import { Button } from '@/components/ui/primitives';
import { repos } from '@/data';
import { activitiesToIcs } from '@/lib/ics';
import { downloadText } from '@/data/backup';
import { categoryMeta } from '@/domain/catalog/activities';
import { todayKey } from '@/lib/date';
import { t } from '@/i18n';
import { useUi } from '@/store/ui';

/** Downloads planned activities as an .ics file so the device calendar can remind you while FoundyFit is closed. */
export async function exportPlansToCalendar() {
  const [acts, settings] = await Promise.all([repos.activities.list(), repos.settings.get()]);
  const { ics, count } = activitiesToIcs(acts, {
    leadMinutes: settings.notifications.reminderLeadMin,
    today: todayKey(),
    calendarName: 'FoundyFit',
    label: (a) => `${t(categoryMeta(a.category).label)}${a.durationMin ? ` · ${a.durationMin} min` : ''} · FoundyFit`,
  });
  if (!count) {
    useUi.getState().toast({ title: t('Nothing to export yet'), body: t('Plan an activity for today or later, then try again.'), tone: 'warn', icon: 'CalendarPlus' });
    return;
  }
  downloadText(`foundyfit-plans-${todayKey()}.ics`, ics, 'text/calendar');
  useUi.getState().toast({ title: t('{n} plans exported', { n: count }), body: t('Open the file to add them to your calendar app with reminders.'), tone: 'success', icon: 'CalendarCheck' });
}

export function CalendarExportButton({ size = 'sm', variant = 'secondary' }: { size?: 'sm' | 'md'; variant?: 'secondary' | 'soft' | 'primary' }) {
  return <Button size={size} variant={variant} icon="CalendarRange" onClick={exportPlansToCalendar}>{t('Add to my calendar app')}</Button>;
}
