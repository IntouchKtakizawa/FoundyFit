import { useMemo, useState } from 'react';
import { t } from '@/i18n';
import { Link, useNavigate } from 'react-router-dom';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import type { Activity, WidgetId } from '@/domain/types';
import { Card, CardHeader, Button, ProgressBar, EmptyState, Badge, cx } from '@/components/ui/primitives';
import { Scale5 } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { Mascot } from '@/components/mascot/Mascot';
import { useMascotMood } from '@/components/mascot/useMascotMood';
import { useActivities, useData, useMascot, useProfile, useSettings, useSnapshot, useToday, useXp, useBalance, useNow } from '@/hooks/useData';
import { expandOccurrences } from '@/domain/recurrence';
import { buildStats, completedOccurrences, recoveryStatus } from '@/domain/stats';
import { categoryMeta, CATEGORIES } from '@/domain/catalog/activities';
import { ACHIEVEMENTS, ACHIEVEMENT_MAP, RARITY_META } from '@/domain/catalog/achievements';
import { challengeProgress } from '@/domain/challenges';
import { titleName } from '@/components/layout/Layout';
import { completeOccurrence, uncompleteOccurrence, saveCheckin, startWorkout } from '@/services/actions';
import { useUi } from '@/store/ui';
import { CHART } from '@/components/charts/theme';
import {
  addDays, eachDay, endOfMonth, formatDate, formatDuration, formatTime, relativeDay, startOfMonth, startOfWeek, diffDays, type DateKey,
} from '@/lib/date';

export const WIDGET_META: Record<WidgetId, { title: string; span: string }> = {
  hero: { title: 'Greeting & level', span: 'lg:col-span-3' },
  quick: { title: 'Quick actions', span: 'lg:col-span-3' },
  checkin: { title: 'Wellness check-in', span: 'lg:col-span-1' },
  week: { title: 'This week', span: 'lg:col-span-2' },
  upcoming: { title: 'Upcoming', span: 'lg:col-span-1' },
  mascot: { title: 'Mascot', span: 'lg:col-span-1' },
  challenges: { title: 'Active challenges', span: 'lg:col-span-1' },
  recovery: { title: 'Recovery status', span: 'lg:col-span-1' },
  recent: { title: 'Recent activity', span: 'lg:col-span-1' },
  achievements: { title: 'Achievements', span: 'lg:col-span-1' },
  calendar: { title: 'Calendar preview', span: 'lg:col-span-1' },
  milestones: { title: 'Personal milestones', span: 'lg:col-span-1' },
  distribution: { title: 'Activity mix', span: 'lg:col-span-1' },
};

function greeting(h: number) {
  if (h < 5) return t('Still up');
  if (h < 12) return t('Good morning');
  if (h < 18) return t('Good afternoon');
  return t('Good evening');
}

// ---------------------------------------------------------------- hero
export function HeroWidget() {
  const profile = useProfile();
  const xp = useXp();
  const coins = useBalance() ?? 0;
  const snap = useSnapshot();
  const today = useToday();
  const now = useNow();
  const settings = useSettings();
  const stats = useMemo(() => (snap ? buildStats(snap, today, settings.weekStartsOn) : undefined), [snap, today, settings.weekStartsOn]);
  return (
    <Card className="relative overflow-hidden p-5 sm:p-6">
      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand/10" />
      <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">{formatDate(today, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
          <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">{t('{greeting}, {name}.', { greeting: greeting(new Date(now).getHours()), name: profile?.displayName || t('friend') })}</h1>
          <p className="mt-1.5 text-sm text-muted">
            {stats?.weekStreak.current ? (stats.weekStreak.current === 1 ? t('Active 1 week in a row.') : t('Active {n} weeks in a row.', { n: stats.weekStreak.current })) : t('Every bit of movement counts.')}{' '}
            <span className="font-semibold text-fg">{titleName(profile?.titleId)}</span>
          </p>
        </div>
        <div className="flex w-full items-center gap-4 md:w-80">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-iris text-white shadow-[0_10px_24px_-10px_rgb(var(--iris))]">
            <span className="text-[10px] font-semibold uppercase opacity-80">{t('Level')}</span>
            <span className="num -mt-2 text-2xl font-extrabold">{xp.level}</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex justify-between text-xs"><span className="font-semibold">{t('{into} / {span} XP', { into: xp.into, span: xp.span })}</span><span className="text-subtle">{t('to level {n}', { n: xp.level + 1 })}</span></div>
            <ProgressBar value={xp.into} max={xp.span} tone="iris" height={10} label={t('XP progress')} />
            <div className="mt-2 flex gap-3 text-xs text-muted">
              <span className="num">{t('{n} XP total', { n: xp.total.toLocaleString() })}</span>
              <span className="flex items-center gap-1"><Icon name="Coins" className="h-3.5 w-3.5 text-[#EAB308]" />{t('{n} coins', { n: coins })}</span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- quick actions
export function QuickWidget() {
  const open = useUi((s) => s.openQuickLog);
  const nav = useNavigate();
  const today = useToday();
  const actions = [
    { label: t('Log activity'), icon: 'Plus', tone: 'bg-brand text-white', on: () => open() },
    { label: t('Start workout'), icon: 'Dumbbell', tone: 'bg-sunken text-fg', on: async () => { await startWorkout(); nav('/workouts'); } },
    { label: t('Check in'), icon: 'HeartHandshake', tone: 'bg-sunken text-fg', on: () => nav('/wellness') },
    { label: t('Plan rest day'), icon: 'BedDouble', tone: 'bg-sunken text-fg', on: () => open({ date: addDays(today, 1), category: 'rest' }) },
    { label: t('Challenges'), icon: 'Flag', tone: 'bg-sunken text-fg', on: () => nav('/challenges') },
  ];
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
      {actions.map((a) => (
        <button key={a.label} type="button" onClick={a.on} className={cx('flex shrink-0 items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition active:scale-[0.97] hover:brightness-95', a.tone)}>
          <Icon name={a.icon} className="h-4 w-4" />{a.label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- check-in
const FACES_ENERGY = ['🪫', '😪', '🙂', '😃', '⚡️'];
const FACES_MOOD = ['😞', '😕', '😐', '🙂', '😄'];
export function CheckinWidget() {
  const today = useToday();
  const entry = useData((r) => r.wellness.byDate(today), [today]);
  const [energy, setEnergy] = useState<number | undefined>();
  const [mood, setMood] = useState<number | undefined>();
  const [busy, setBusy] = useState(false);
  return (
    <Card className="card-pad">
      <CardHeader title={t('Daily check-in')} icon="HeartHandshake" subtitle={t('How are you feeling today?')} action={<Link to="/wellness" className="text-xs font-semibold text-brand">{t('Full check-in')}</Link>} />
      {entry ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl bg-go-soft px-3 py-2 text-sm font-semibold text-go-ink"><Icon name="CheckCircle2" className="h-4 w-4" />{t('Checked in today. Thank you!')}</div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <Mini label={t('Energy')} value={entry.energy ? FACES_ENERGY[entry.energy - 1] : '–'} />
            <Mini label={t('Mood')} value={entry.mood ? FACES_MOOD[entry.mood - 1] : '–'} />
            <Mini label={t('Sleep')} value={entry.sleepHours ? t('{n} h', { n: entry.sleepHours }) : '–'} />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <Scale5 label={t('Energy')} faces={FACES_ENERGY} lowLabel={t('Low')} highLabel={t('High')} value={energy} onChange={setEnergy} />
          <Scale5 label={t('Mood')} faces={FACES_MOOD} lowLabel={t('Meh')} highLabel={t('Great')} value={mood} onChange={setMood} />
          <Button variant="primary" className="w-full" loading={busy} disabled={!energy && !mood} onClick={async () => { setBusy(true); try { await saveCheckin({ date: today, energy, mood }); } finally { setBusy(false); } }}>{t('Save check-in')}</Button>
        </div>
      )}
    </Card>
  );
}
function Mini({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-sunken p-2"><div className="text-lg">{value}</div><div className="text-subtle">{label}</div></div>;
}

// ---------------------------------------------------------------- week overview
export function WeekWidget() {
  const acts = useActivities() ?? [];
  const settings = useSettings();
  const today = useToday();
  const start = startOfWeek(today, settings.weekStartsOn);
  const days = eachDay(start, addDays(start, 6));
  const done = completedOccurrences(acts).filter((c) => c.date >= start && c.date <= addDays(start, 6));
  const planned = expandOccurrences(acts, start, addDays(start, 6));
  const active = done.filter((c) => c.category !== 'rest');
  const minutes = active.reduce((s, c) => s + c.durationMin, 0);
  const perDay = days.map((d) => ({ d, min: active.filter((c) => c.date === d).reduce((s, c) => s + c.durationMin, 0), occ: planned.filter((o) => o.date === d), rest: done.some((c) => c.date === d && c.category === 'rest') }));
  const top = Math.max(30, ...perDay.map((p) => p.min));
  return (
    <Card className="card-pad">
      <CardHeader title={t('This week')} icon="CalendarDays" subtitle={`${formatDate(start, { month: 'short', day: 'numeric' })} – ${formatDate(addDays(start, 6), { month: 'short', day: 'numeric' })}`} action={<Link to="/reports" className="text-xs font-semibold text-brand">{t('Reports')}</Link>} />
      <div className="mb-4 grid grid-cols-3 gap-2">
        <Stat label={t('Sessions')} value={active.length} />
        <Stat label={t('Active time')} value={formatDuration(minutes)} />
        <Stat label={t('Active days')} value={`${new Set(active.map((a) => a.date)).size}/7`} />
      </div>
      <div className="flex items-end gap-2" role="img" aria-label={t('Active minutes per day this week, total {n} minutes', { n: minutes })}>
        {perDay.map((p) => (
          <div key={p.d} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="relative flex h-[96px] w-full items-end justify-center">
              <div className={cx('w-full max-w-[34px] rounded-lg transition-all', p.min ? 'bg-brand' : p.rest ? 'bg-iris/40' : 'bg-sunken')} style={{ height: Math.max(6, Math.round((p.min / top) * 96)) }} title={t('{n} min', { n: p.min })} />
              {p.rest && !p.min && <Icon name="BedDouble" className="absolute bottom-1 h-3.5 w-3.5 text-iris-ink" />}
            </div>
            <div className="flex h-2 gap-0.5">{p.occ.slice(0, 3).map((o) => <span key={o.key} className={cx('h-1.5 w-1.5 rounded-full', !o.completed && 'opacity-35')} style={{ background: o.activity.color ?? categoryMeta(o.activity.category).color }} />)}</div>
            <span className={cx('text-[11px] font-semibold', p.d === today ? 'text-brand' : 'text-subtle')}>{formatDate(p.d, { weekday: 'narrow' })}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}
function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-xl bg-sunken px-3 py-2"><div className="num text-lg font-bold">{value}</div><div className="text-[11px] text-subtle">{label}</div></div>;
}

// ---------------------------------------------------------------- upcoming
export function UpcomingWidget() {
  const acts = useActivities();
  const today = useToday();
  const occ = expandOccurrences(acts ?? [], today, addDays(today, 7)).filter((o) => !(o.date === today && o.completed)).slice(0, 5);
  return (
    <Card className="card-pad">
      <CardHeader title={t('Upcoming')} icon="Clock" action={<Link to="/calendar" className="text-xs font-semibold text-brand">{t('Calendar')}</Link>} />
      {!acts ? null : !occ.length ? (
        <EmptyState icon="CalendarPlus" title={t('Nothing planned yet')} body={t('Plan your next walk, workout or rest day.')} action={<Button size="sm" variant="soft" icon="Plus" onClick={() => useUi.getState().openQuickLog({ date: addDays(today, 1) })}>{t('Plan something')}</Button>} />
      ) : (
        <ul className="space-y-1.5">{occ.map((o) => <OccurrenceRow key={o.key} activity={o.activity} date={o.date} completed={o.completed} today={today} />)}</ul>
      )}
    </Card>
  );
}

export function OccurrenceRow({ activity, date, completed, today }: { activity: Activity; date: DateKey; completed: boolean; today: DateKey }) {
  const m = categoryMeta(activity.category);
  const future = date > today;
  return (
    <li className="flex items-center gap-3 rounded-xl p-2 hover:bg-sunken">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: `${activity.color ?? m.color}22`, color: activity.color ?? m.color }}><Icon name={m.icon} className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1">
        <p className={cx('truncate text-sm font-semibold', completed && 'text-subtle line-through')}>{activity.name}</p>
        <p className="text-xs text-subtle">{t(relativeDay(date, today))}{activity.startTime ? ` · ${formatTime(activity.startTime)}` : ''}{activity.durationMin ? ` · ${formatDuration(activity.durationMin)}` : ''}</p>
      </div>
      <button
        type="button" disabled={future}
        onClick={() => (completed ? uncompleteOccurrence(activity.id, date) : completeOccurrence(activity.id, date))}
        aria-label={completed ? t('Mark {name} as not done', { name: activity.name }) : future ? t('{name} is planned for later', { name: activity.name }) : t('Mark {name} as done', { name: activity.name })}
        className={cx('grid h-8 w-8 place-items-center rounded-full border-2 transition', completed ? 'border-go bg-go text-white' : 'border-border text-transparent hover:border-go hover:text-go', future && 'opacity-30')}
      >
        <Icon name="Check" className="h-4 w-4" />
      </button>
    </li>
  );
}

// ---------------------------------------------------------------- mascot
const LINES = {
  idle: ['Ready when you are!', 'A little movement goes a long way.', 'Hydration check! 💧', 'You showed up. That counts.'],
  wave: ['Hey hey! 👋', 'Nice to see you!'],
  silly: ['Did someone say stretch break?', 'I did a cartwheel. Mentally.'],
  celebrate: ['WOOO! Look at you go!', 'That was awesome!'],
  exercise: ['Workout mode: ON 💪', 'You got this!'],
  sleep: ['Zzz… rest is training too.', 'Recharging… 🔋'],
};
export function MascotWidget() {
  const mascot = useMascot();
  const mood = useMascotMood();
  const now = useNow();
  const lines = LINES[mood];
  const line = t(lines[Math.floor(now / 15000) % lines.length]);
  return (
    <Card className="overflow-hidden">
      <div className="relative">
        <Mascot mascot={mascot} mood={mood} size="100%" className="block aspect-square max-h-64 w-full" />
        <div className="absolute left-3 right-3 top-3 rounded-2xl bg-surface/95 px-3 py-2 text-sm font-semibold shadow-card" aria-live="polite">{line}</div>
      </div>
      <div className="flex items-center justify-between p-4">
        <div><p className="font-display font-bold">{mascot?.name ?? 'Foundy'}</p><p className="text-xs text-subtle">{t('Your workout buddy')}</p></div>
        <Link to="/mascot" className="text-xs font-semibold text-brand">{t('Customise')}</Link>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- challenges
export function ChallengesWidget() {
  const challenges = useData((r) => r.challenges.list());
  const snap = useSnapshot();
  const active = (challenges ?? []).filter((c) => c.status === 'active').slice(0, 3);
  const completed = useMemo(() => completedOccurrences(snap?.activities ?? []), [snap]);
  return (
    <Card className="card-pad">
      <CardHeader title={t('Challenges')} icon="Flag" action={<Link to="/challenges" className="text-xs font-semibold text-brand">{t('See all')}</Link>} />
      {!active.length ? (
        <EmptyState icon="Flag" title={t('No active challenges')} body={t('Pick a gentle daily or weekly goal.')} action={<Link to="/challenges"><Button size="sm" variant="soft">{t('Browse challenges')}</Button></Link>} />
      ) : (
        <ul className="space-y-3">
          {active.map((c) => {
            const p = challengeProgress(c, { completed, workouts: snap?.workouts ?? [], wellness: snap?.wellness ?? [] });
            return (
              <li key={c.id}>
                <div className="mb-1 flex items-center justify-between gap-2 text-sm"><span className="flex min-w-0 items-center gap-2 font-semibold"><Icon name={c.icon} className="h-4 w-4 shrink-0 text-brand" /><span className="truncate">{t(c.title)}</span></span><span className="num shrink-0 text-xs text-subtle">{p.current}/{p.target}</span></div>
                <ProgressBar value={p.current} max={p.target} tone="go" />
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- recovery
export function RecoveryWidget() {
  const wellness = useData((r) => r.wellness.list());
  const latest = [...(wellness ?? [])].sort((a, b) => b.date.localeCompare(a.date))[0];
  const today = useToday();
  const recent = latest && diffDays(today, latest.date) <= 1 ? latest : undefined;
  const st = recoveryStatus(recent);
  const tone = st.level === 'fresh' ? 'bg-go-soft text-go-ink' : st.level === 'easy' ? 'bg-iris-soft text-iris-ink' : st.level === 'steady' ? 'bg-brand-soft text-brand-strong' : 'bg-sunken text-muted';
  return (
    <Card className="card-pad">
      <CardHeader title={t('Recovery')} icon="BatteryMedium" subtitle={t('Based on what you told us')} />
      <div className={cx('rounded-2xl p-4', tone)}>
        <p className="font-display text-xl font-bold">{t(st.label)}</p>
        <p className="mt-1 text-sm opacity-90">{t(st.detail)}</p>
      </div>
      <p className="mt-3 text-[11px] text-subtle">{t('Not medical advice. Listen to your body.')}</p>
    </Card>
  );
}

// ---------------------------------------------------------------- recent
export function RecentWidget() {
  const acts = useActivities();
  const done = completedOccurrences(acts ?? []).slice(-5).reverse();
  const today = useToday();
  return (
    <Card className="card-pad">
      <CardHeader title={t('Recent activity')} icon="History" action={<Link to="/history" className="text-xs font-semibold text-brand">{t('History')}</Link>} />
      {!done.length ? (
        <EmptyState icon="Footprints" title={t('No activity yet')} body={t('Log your first activity to start your story.')} action={<Button size="sm" variant="primary" icon="Plus" onClick={() => useUi.getState().openQuickLog()}>{t('Log activity')}</Button>} />
      ) : (
        <ul className="space-y-1">
          {done.map((c) => {
            const m = categoryMeta(c.category);
            return (
              <li key={`${c.activityId}:${c.date}`} className="flex items-center gap-3 rounded-xl p-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: `${m.color}22`, color: m.color }}><Icon name={m.icon} className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{c.name}</p><p className="text-xs text-subtle">{t(relativeDay(c.date, today))}{c.durationMin ? ` · ${formatDuration(c.durationMin)}` : ''}</p></div>
                {c.fromWorkout && <Badge>{t('Workout')}</Badge>}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- achievements
export function AchievementsWidget() {
  const snap = useSnapshot();
  const today = useToday();
  const { recent, next } = useMemo(() => {
    if (!snap) return { recent: [], next: [] };
    const stats = buildStats(snap, today);
    const have = new Set(snap.unlocks.map((u) => u.id));
    const recent = [...snap.unlocks].sort((a, b) => b.unlockedAt - a.unlockedAt).slice(0, 3).map((u) => ACHIEVEMENT_MAP[u.id]).filter(Boolean);
    const next = ACHIEVEMENTS.filter((a) => !have.has(a.id)).map((a) => ({ a, p: a.progress(stats) })).sort((x, y) => y.p.current / y.p.target - x.p.current / x.p.target).slice(0, 2);
    return { recent, next };
  }, [snap, today]);
  return (
    <Card className="card-pad">
      <CardHeader title={t('Achievements')} icon="Award" subtitle={snap ? t('{n} of {total} unlocked', { n: snap.unlocks.length, total: ACHIEVEMENTS.length }) : undefined} action={<Link to="/achievements" className="text-xs font-semibold text-brand">{t('All')}</Link>} />
      {recent.length > 0 && (
        <div className="mb-4 flex gap-2">
          {recent.map((a) => (
            <div key={a.id} className="flex flex-1 flex-col items-center gap-1 rounded-xl bg-sunken p-2 text-center" title={t(a.description)}>
              <span className="grid h-10 w-10 place-items-center rounded-full text-white" style={{ background: RARITY_META[a.rarity].color }}><Icon name={a.icon} className="h-5 w-5" /></span>
              <span className="line-clamp-2 text-[11px] font-semibold leading-tight">{t(a.name)}</span>
            </div>
          ))}
        </div>
      )}
      <p className="eyebrow mb-2">{t('Up next')}</p>
      <ul className="space-y-3">
        {next.map(({ a, p }) => (
          <li key={a.id}>
            <div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate font-semibold">{t(a.name)}</span><span className="num text-xs text-subtle">{p.current}/{p.target}</span></div>
            <ProgressBar value={p.current} max={p.target} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ---------------------------------------------------------------- calendar preview
export function CalendarWidget() {
  const acts = useActivities() ?? [];
  const settings = useSettings();
  const today = useToday();
  const nav = useNavigate();
  const start = startOfWeek(startOfMonth(today), settings.weekStartsOn);
  const end = endOfMonth(today);
  const days = eachDay(start, addDays(start, Math.ceil((diffDays(end, start) + 1) / 7) * 7 - 1));
  const occ = expandOccurrences(acts, start, days[days.length - 1]);
  const byDay = new Map<string, typeof occ>();
  for (const o of occ) byDay.set(o.date, [...(byDay.get(o.date) ?? []), o]);
  return (
    <Card className="card-pad">
      <CardHeader title={formatDate(today, { month: 'long', year: 'numeric' })} icon="Calendar" action={<Link to="/calendar" className="text-xs font-semibold text-brand">{t('Open')}</Link>} />
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-subtle">
        {days.slice(0, 7).map((d) => <span key={d}>{formatDate(d, { weekday: 'narrow' })}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((d) => {
          const list = byDay.get(d) ?? [];
          const inMonth = d.slice(0, 7) === today.slice(0, 7);
          return (
            <button key={d} type="button" onClick={() => nav(`/calendar?date=${d}`)} aria-label={t('{date}, {n} activities', { date: formatDate(d, { weekday: 'long', month: 'long', day: 'numeric' }), n: list.length })}
              className={cx('flex aspect-square flex-col items-center justify-center gap-0.5 rounded-lg text-xs transition hover:bg-sunken', !inMonth && 'opacity-35', d === today && 'bg-brand-soft font-bold text-brand-strong')}>
              {Number(d.slice(8))}
              <span className="flex h-1.5 gap-0.5">{list.slice(0, 3).map((o) => <span key={o.key} className={cx('h-1.5 w-1.5 rounded-full', !o.completed && 'opacity-40')} style={{ background: o.activity.color ?? categoryMeta(o.activity.category).color }} />)}</span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- milestones
export function MilestonesWidget() {
  const list = useData((r) => r.milestones.list());
  const open = (list ?? []).filter((m) => !m.completedAt).slice(0, 3);
  const done = (list ?? []).filter((m) => m.completedAt).length;
  return (
    <Card className="card-pad">
      <CardHeader title={t('Personal milestones')} icon="Mountain" subtitle={done ? t('{n} reached', { n: done }) : undefined} action={<Link to="/achievements#milestones" className="text-xs font-semibold text-brand">{t('Manage')}</Link>} />
      {!open.length ? (
        <EmptyState icon="Mountain" title={t('Set a milestone')} body={t('Something personal, like “Swim 20 lengths” or “Learn a cartwheel”.')} action={<Link to="/achievements#milestones"><Button size="sm" variant="soft" icon="Plus">{t('Add milestone')}</Button></Link>} />
      ) : (
        <ul className="space-y-3">
          {open.map((m) => (
            <li key={m.id}>
              <div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate font-semibold">{m.title}</span><span className="num text-xs text-subtle">{m.current}/{m.target} {m.unit}</span></div>
              <ProgressBar value={m.current} max={m.target} tone="iris" />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- distribution
export function DistributionWidget() {
  const acts = useActivities() ?? [];
  const today = useToday();
  const [range, setRange] = useState<7 | 30>(30);
  const from = addDays(today, -(range - 1));
  const done = completedOccurrences(acts).filter((c) => c.date >= from && c.date <= today && c.category !== 'rest');
  const data = CATEGORIES.map((c) => ({ name: t(c.label), value: done.filter((d) => d.category === c.id).reduce((s, d) => s + Math.max(d.durationMin, 1), 0), color: c.color })).filter((d) => d.value > 0);
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <Card className="card-pad">
      <CardHeader title={t('Activity mix')} icon="Shuffle" subtitle={t('By active minutes, last {n} days', { n: range })} action={
        <div className="flex gap-1">{([7, 30] as const).map((r) => <button key={r} type="button" onClick={() => setRange(r)} className={cx('rounded-lg px-2 py-1 text-xs font-semibold', range === r ? 'bg-sunken text-fg' : 'text-subtle')}>{t('{n}d', { n: r })}</button>)}</div>
      } />
      {!data.length ? (
        <EmptyState icon="Shuffle" title={t('No activity in this range')} body={t('Your mix of activities will show up here.')} />
      ) : (
        <div className="flex items-center gap-4">
          <div className="h-36 w-36 shrink-0">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius={42} outerRadius={64} paddingAngle={2} strokeWidth={0}>
                  {data.map((d) => <Cell key={d.name} fill={d.color} />)}
                </Pie>
                <Tooltip {...CHART.tooltip} formatter={(v: number) => formatDuration(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="min-w-0 flex-1 space-y-1.5 text-xs">
            {data.sort((a, b) => b.value - a.value).slice(0, 5).map((d) => (
              <li key={d.name} className="flex items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} /><span className="flex-1 truncate">{d.name}</span><span className="num font-semibold">{Math.round((d.value / total) * 100)}%</span></li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

export const WIDGETS: Record<WidgetId, () => JSX.Element> = {
  hero: HeroWidget, quick: QuickWidget, checkin: CheckinWidget, week: WeekWidget, upcoming: UpcomingWidget, mascot: MascotWidget,
  challenges: ChallengesWidget, recovery: RecoveryWidget, recent: RecentWidget, achievements: AchievementsWidget, calendar: CalendarWidget,
  milestones: MilestonesWidget, distribution: DistributionWidget,
};
