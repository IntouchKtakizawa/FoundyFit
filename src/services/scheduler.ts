// Local reminder scheduler. Runs while FoundyFit is open (1.0 has no push
// server, so nothing can fire while the app is closed).
import { repos } from '@/data';
import { expandOccurrences } from '@/domain/recurrence';
import { addDays, startOfWeek, timeToMinutes, todayKey, formatDate, formatTime } from '@/lib/date';
import { t as tr } from '@/i18n';
import { completedOccurrences } from '@/domain/stats';
import { notify } from './notify';

export async function runScheduler(now = new Date()) {
  const settings = await repos.settings.get();
  if (!settings.notifications.enabled) return;
  const today = todayKey(now);
  const mins = now.getHours() * 60 + now.getMinutes();
  const activities = await repos.activities.list();

  // Upcoming planned activities.
  const lead = settings.notifications.reminderLeadMin;
  for (const o of expandOccurrences(activities, today, today)) {
    if (o.completed || !o.activity.reminder) continue;
    const start = timeToMinutes(o.activity.startTime);
    if (start === null) continue;
    if (mins >= start - lead && mins <= start) {
      await notify(`n:remind:${o.key}`, 'activity', tr('Coming up: {name}', { name: o.activity.name }), tr('Starts at {time}. Have fun!', { time: formatTime(o.activity.startTime) }), '/calendar');
    }
  }

  // Optional daily workout reminder.
  const daily = settings.notifications.dailyReminder;
  const dailyAt = timeToMinutes(daily.time);
  if (daily.enabled && dailyAt !== null && mins >= dailyAt) {
    const doneToday = completedOccurrences(activities).some((c) => c.date === today);
    if (!doneToday) await notify(`n:daily:${today}`, 'workout', tr('Time to move?'), tr('A walk, a stretch or a rest day all count. You choose.'), '/calendar');
  }

  // Challenge reminders on the last day.
  for (const c of await repos.challenges.list()) {
    if (c.status === 'active' && c.reminder && c.endDate === today && mins >= 17 * 60) {
      await notify(`n:chal-last:${c.id}`, 'challenge', tr('Last day: {title}', { title: tr(c.title) }), tr('No pressure. You can always adjust or leave a challenge.'), '/challenges');
    }
  }

  // Weekly report availability (first open of a new week).
  const thisWeek = startOfWeek(today, settings.weekStartsOn);
  const lastWeek = addDays(thisWeek, -7);
  if (settings.lastWeeklyReport !== thisWeek && completedOccurrences(activities).some((c) => c.date >= lastWeek && c.date < thisWeek)) {
    const added = await notify(`n:report:${thisWeek}`, 'report', tr('Your weekly report is ready'), tr('See your week of {date} in Reports.', { date: formatDate(lastWeek, { month: 'short', day: 'numeric' }) }), '/reports');
    if (added) await repos.settings.save({ ...settings, lastWeeklyReport: thisWeek, updatedAt: Date.now() });
  }

  // Gentle recovery reminder after six active days in a row without a rest day.
  const recent = new Set(completedOccurrences(activities).filter((c) => c.category !== 'rest').map((c) => c.date));
  const rests = new Set([...completedOccurrences(activities).filter((c) => c.category === 'rest').map((c) => c.date), ...(await repos.wellness.list()).filter((w) => w.isRestDay).map((w) => w.date)]);
  let streak = 0;
  for (let d = today; recent.has(d) && !rests.has(d); d = addDays(d, -1)) streak++;
  if (streak >= 6) {
    await notify(`n:recovery:${thisWeek}`, 'recovery', tr('Recovery is training too'), tr('You’ve been active {n} days in a row. Consider planning a rest day soon.', { n: streak }), '/calendar');
  }
}

let timer: ReturnType<typeof setInterval> | undefined;
export function startScheduler() {
  if (timer) return;
  const tick = () => runScheduler().catch((e) => console.error('[FoundyFit] scheduler', e));
  setTimeout(tick, 3000);
  timer = setInterval(tick, 60_000);
}
