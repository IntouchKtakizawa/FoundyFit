// Local reminder scheduler. Runs while FoundyFit is open (1.0 has no push
// server, so nothing can fire while the app is closed).
import { repos } from '@/data';
import { expandOccurrences } from '@/domain/recurrence';
import { addDays, startOfWeek, timeToMinutes, todayKey, formatDate } from '@/lib/date';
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
      await notify(`n:remind:${o.key}`, 'activity', `Coming up: ${o.activity.name}`, `Starts at ${o.activity.startTime}. Have fun!`, '/calendar');
    }
  }

  // Optional daily workout reminder.
  const daily = settings.notifications.dailyReminder;
  const dailyAt = timeToMinutes(daily.time);
  if (daily.enabled && dailyAt !== null && mins >= dailyAt) {
    const doneToday = completedOccurrences(activities).some((c) => c.date === today);
    if (!doneToday) await notify(`n:daily:${today}`, 'workout', 'Time to move?', 'A walk, a stretch or a rest day all count. You choose.', '/calendar');
  }

  // Challenge reminders on the last day.
  for (const c of await repos.challenges.list()) {
    if (c.status === 'active' && c.reminder && c.endDate === today && mins >= 17 * 60) {
      await notify(`n:chal-last:${c.id}`, 'challenge', `Last day: ${c.title}`, 'No pressure. You can always adjust or leave a challenge.', '/challenges');
    }
  }

  // Weekly report availability (first open of a new week).
  const thisWeek = startOfWeek(today, settings.weekStartsOn);
  const lastWeek = addDays(thisWeek, -7);
  if (settings.lastWeeklyReport !== thisWeek && completedOccurrences(activities).some((c) => c.date >= lastWeek && c.date < thisWeek)) {
    const added = await notify(`n:report:${thisWeek}`, 'report', 'Your weekly report is ready', `See your week of ${formatDate(lastWeek, { month: 'short', day: 'numeric' })} in Reports.`, '/reports');
    if (added) await repos.settings.save({ ...settings, lastWeeklyReport: thisWeek, updatedAt: Date.now() });
  }

  // Gentle recovery reminder after six active days in a row without a rest day.
  const recent = new Set(completedOccurrences(activities).filter((c) => c.category !== 'rest').map((c) => c.date));
  const rests = new Set([...completedOccurrences(activities).filter((c) => c.category === 'rest').map((c) => c.date), ...(await repos.wellness.list()).filter((w) => w.isRestDay).map((w) => w.date)]);
  let streak = 0;
  for (let d = today; recent.has(d) && !rests.has(d); d = addDays(d, -1)) streak++;
  if (streak >= 6) {
    await notify(`n:recovery:${thisWeek}`, 'recovery', 'Recovery is training too', `You've been active ${streak} days in a row. Consider planning a rest day soon.`, '/calendar');
  }
}

let timer: ReturnType<typeof setInterval> | undefined;
export function startScheduler() {
  if (timer) return;
  const tick = () => runScheduler().catch((e) => console.error('[FoundyFit] scheduler', e));
  setTimeout(tick, 3000);
  timer = setInterval(tick, 60_000);
}
