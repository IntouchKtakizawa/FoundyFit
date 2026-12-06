import { t, LANGUAGES, getLang } from '@/i18n';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ActivityCategory, GoalId, ThemeMode } from '@/domain/types';
import { AVATARS, CATEGORIES, GOALS } from '@/domain/catalog/activities';
import { MASCOT_COLORS } from '@/domain/catalog/shop';
import { Mascot } from '@/components/mascot/Mascot';
import { Button, cx } from '@/components/ui/primitives';
import { Segmented, Toggle } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { completeOnboarding, saveSettings } from '@/services/actions';
import { browserNotificationsSupported, requestBrowserPermission } from '@/services/notify';
import type { Units } from '@/lib/units';

const STEPS = ['welcome', 'you', 'activities', 'goals', 'units', 'mascot', 'theme', 'reminders'] as const;
type Step = (typeof STEPS)[number];
const OPTIONAL: Step[] = ['activities', 'goals', 'units', 'mascot', 'theme', 'reminders'];

export default function Onboarding() {
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('fox');
  const [acts, setActs] = useState<ActivityCategory[]>([]);
  const [goals, setGoals] = useState<GoalId[]>([]);
  const [units, setUnits] = useState<Units>(() => (navigator.language === 'en-US' ? 'imperial' : 'metric'));
  const [weekStart, setWeekStart] = useState<0 | 1>(navigator.language === 'en-US' ? 0 : 1);
  const [mascotName, setMascotName] = useState('Foundy');
  const [mascotColor, setMascotColor] = useState('orange');
  const [theme, setTheme] = useState<ThemeMode>('system');
  const [daily, setDaily] = useState(false);
  const [dailyTime, setDailyTime] = useState('18:00');
  const [browser, setBrowser] = useState(false);
  const [perm, setPerm] = useState<string>(browserNotificationsSupported() ? Notification.permission : 'unsupported');
  const [busy, setBusy] = useState(false);

  const step = STEPS[i];
  const go = (d: number) => { setDir(d); setI((v) => Math.max(0, Math.min(STEPS.length - 1, v + d))); };
  const previewTheme = (t: ThemeMode) => {
    setTheme(t);
    const dark = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  };

  async function finish() {
    setBusy(true);
    try {
      await completeOnboarding({
        profile: { displayName: name, avatar, preferredActivities: acts, goals },
        settings: { theme, units, weekStartsOn: weekStart, notifications: { browser: browser && perm === 'granted', dailyReminder: { enabled: daily, time: dailyTime } } },
        mascot: { name: mascotName, color: mascotColor },
      });
    } finally {
      setBusy(false);
    }
  }

  const canNext = step !== 'you' || name.trim().length > 0;

  return (
    <div className="relative flex min-h-dvh flex-col bg-bg">
      <div className="safe-top mx-auto flex w-full max-w-xl items-center justify-between px-5 pt-5">
        <span className="font-display text-lg font-extrabold">{t('Foundy')}<span className="text-brand">{t('Fit')}</span></span>
        <div className="flex items-center gap-1.5" aria-label={`Step ${i + 1} of ${STEPS.length}`}>
          {STEPS.map((s, idx) => <span key={s} className={cx('h-1.5 rounded-full transition-all', idx === i ? 'w-6 bg-brand' : idx < i ? 'w-1.5 bg-brand/60' : 'w-1.5 bg-border')} />)}
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-5 pb-6 pt-4">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={step} custom={dir} className="flex-1"
            initial={{ opacity: 0, x: dir * 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -40 }} transition={{ duration: 0.22 }}
          >
            {step === 'welcome' && (
              <div className="flex flex-col items-center pt-6 text-center">
                <Mascot mood="wave" size={220} mascot={{ color: mascotColor, equipped: { head: 'head-sweatband', background: 'bg-park' } }} />
                <p className="eyebrow mt-6">{t('FoundyFit 1.1 · The Foundation Update')}</p>
                <h1 className="mt-2 text-4xl font-extrabold leading-tight sm:text-5xl">{t('Get active.')}<br />{t('Level up.')}{' '}<span className="text-brand">{t('Together.')}</span></h1>
                <p className="mt-4 max-w-md text-muted">{t('Plan workouts, log any activity, check in on how you feel and earn rewards for showing up. Everything stays private on this device.')}</p>
                <div className="mt-6 flex flex-wrap justify-center gap-2" role="radiogroup" aria-label={t('Language')}>
                  <Icon name="Languages" className="mr-1 mt-2 h-4 w-4 text-subtle" />
                  {LANGUAGES.map((l) => (
                    <button key={l.id} type="button" role="radio" aria-checked={getLang() === l.id} onClick={() => saveSettings({ language: l.id })}
                      className={cx('chip', getLang() === l.id && 'chip-on')}>{l.label}</button>
                  ))}
                </div>
              </div>
            )}

            {step === 'you' && (
              <StepShell title={t('First, what should we call you?')} subtitle={t('This stays on your device.')}>
                <input autoFocus className="input text-lg" placeholder={t('Your name or nickname')} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && canNext && go(1)} aria-label={t('Display name')} />
                <p className="label mt-6">{t('Pick an avatar')}</p>
                <div className="grid grid-cols-6 gap-2">
                  {AVATARS.map((a) => (
                    <button key={a.id} type="button" onClick={() => setAvatar(a.id)} aria-pressed={avatar === a.id} aria-label={a.id}
                      className={cx('grid aspect-square place-items-center rounded-2xl text-2xl transition active:scale-95', avatar === a.id ? 'ring-[3px] ring-brand' : 'ring-1 ring-border')}
                      style={{ background: a.bg }}>{a.emoji}</button>
                  ))}
                </div>
              </StepShell>
            )}

            {step === 'activities' && (
              <StepShell title={t('What do you enjoy doing?')} subtitle={t('Pick any. We\'ll put them up front when you log.')}>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CATEGORIES.filter((c) => c.id !== 'rest' && c.id !== 'other').map((c) => {
                    const on = acts.includes(c.id);
                    return (
                      <button key={c.id} type="button" aria-pressed={on} onClick={() => setActs(on ? acts.filter((x) => x !== c.id) : [...acts, c.id])}
                        className={cx('flex items-center gap-3 rounded-2xl border p-3 text-left text-sm font-semibold transition', on ? 'border-brand bg-brand-soft' : 'border-border bg-surface hover:border-fg/20')}>
                        <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: `${c.color}22`, color: c.color }}><Icon name={c.icon} className="h-5 w-5" /></span>
                        {t(c.label)}
                      </button>
                    );
                  })}
                </div>
              </StepShell>
            )}

            {step === 'goals' && (
              <StepShell title={t('What would feel good to work on?')} subtitle={t('Optional, and you can change these any time.')}>
                <div className="space-y-2">
                  {GOALS.map((g) => {
                    const on = goals.includes(g.id);
                    return (
                      <button key={g.id} type="button" aria-pressed={on} onClick={() => setGoals(on ? goals.filter((x) => x !== g.id) : [...goals, g.id])}
                        className={cx('flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition', on ? 'border-brand bg-brand-soft' : 'border-border bg-surface hover:border-fg/20')}>
                        <span className={cx('grid h-10 w-10 place-items-center rounded-xl', on ? 'bg-brand text-white' : 'bg-sunken text-muted')}><Icon name={g.icon} className="h-5 w-5" /></span>
                        <span className="flex-1"><span className="block text-sm font-semibold">{t(g.label)}</span><span className="block text-xs text-muted">{t(g.blurb)}</span></span>
                        {on && <Icon name="Check" className="h-5 w-5 text-brand" />}
                      </button>
                    );
                  })}
                </div>
              </StepShell>
            )}

            {step === 'units' && (
              <StepShell title={t('Units and calendar')} subtitle={t('How should we show weights, distances and weeks?')}>
                <div className="space-y-6">
                  <div><p className="label">{t('Measurement units')}</p><Segmented label={t('Units')} value={units} onChange={setUnits} options={[{ value: 'metric', label: 'Metric (kg, km)' }, { value: 'imperial', label: 'Imperial (lb, mi)' }]} /></div>
                  <div><p className="label">{t('Week starts on')}</p><Segmented label={t('Week start')} value={String(weekStart) as '0' | '1'} onChange={(v) => setWeekStart(Number(v) as 0 | 1)} options={[{ value: '1', label: 'Monday' }, { value: '0', label: 'Sunday' }]} /></div>
                </div>
              </StepShell>
            )}

            {step === 'mascot' && (
              <StepShell title={t('Meet your buddy')} subtitle={t('Your mascot cheers you on and never judges. Unlock outfits as you go.')}>
                <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                  <div className="overflow-hidden rounded-[28px] shadow-card"><Mascot mood="silly" size={180} mascot={{ color: mascotColor, equipped: { head: 'head-sweatband', background: 'bg-park', body: 'body-tank', feet: 'feet-sneakers' } }} /></div>
                  <div className="w-full flex-1 space-y-4">
                    <div><label className="label" htmlFor="mname">{t('Name')}</label><input id="mname" className="input" value={mascotName} maxLength={24} onChange={(e) => setMascotName(e.target.value)} /></div>
                    <div>
                      <p className="label">{t('Colour')}</p>
                      <div className="flex flex-wrap gap-2">
                        {MASCOT_COLORS.map((c) => <button key={c.id} type="button" aria-label={t(c.name)} aria-pressed={mascotColor === c.id} onClick={() => setMascotColor(c.id)} className={cx('h-10 w-10 rounded-full border-[3px] transition', mascotColor === c.id ? 'scale-110 border-fg' : 'border-transparent')} style={{ background: c.body }} />)}
                      </div>
                    </div>
                  </div>
                </div>
              </StepShell>
            )}

            {step === 'theme' && (
              <StepShell title={t('Light or dark?')} subtitle={t('Change it whenever you like in Settings.')}>
                <div className="grid grid-cols-3 gap-3">
                  {([['light', 'Sun', 'Light'], ['dark', 'Moon', 'Dark'], ['system', 'Smartphone', 'Match device']] as const).map(([v, icon, label]) => (
                    <button key={v} type="button" aria-pressed={theme === v} onClick={() => previewTheme(v)} className={cx('flex flex-col items-center gap-2 rounded-2xl border p-4 text-sm font-semibold', theme === v ? 'border-brand bg-brand-soft' : 'border-border bg-surface')}>
                      <Icon name={icon} className="h-6 w-6" />{t(label)}
                    </button>
                  ))}
                </div>
              </StepShell>
            )}

            {step === 'reminders' && (
              <StepShell title={t('Want a gentle nudge?')} subtitle={t('Optional. Reminders appear while FoundyFit is open; browsers can\'t deliver them when it\'s closed.')}>
                <div className="card divide-y divide-border px-4">
                  <Toggle checked={daily} onChange={setDaily} label={t('Daily movement reminder')} description={t('Only if you haven\'t logged anything yet that day.')} />
                  {daily && <div className="flex items-center justify-between py-3 text-sm"><span>{t('Remind me at')}</span><input type="time" className="input w-32" value={dailyTime} onChange={(e) => setDailyTime(e.target.value)} aria-label={t('Reminder time')} /></div>}
                  <div className="py-3">
                    <Toggle checked={browser} disabled={perm === 'unsupported' || perm === 'denied'} onChange={async (v) => {
                      if (v && perm !== 'granted') { const p = await requestBrowserPermission(); setPerm(p); setBrowser(p === 'granted'); } else setBrowser(v);
                    }} label={t('System notifications')} description={perm === 'unsupported' ? 'Not supported in this browser. In-app notifications still work.' : perm === 'denied' ? 'Blocked in your browser settings. In-app notifications still work.' : 'Asks your browser for permission.'} />
                  </div>
                </div>
              </StepShell>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="safe-bottom mt-6 flex items-center gap-2">
          {i > 0 && <Button variant="ghost" icon="ChevronLeft" onClick={() => go(-1)}>{t('Back')}</Button>}
          <div className="flex-1" />
          {OPTIONAL.includes(step) && i < STEPS.length - 1 && <Button variant="ghost" onClick={() => go(1)}>{t('Skip')}</Button>}
          {i < STEPS.length - 1 ? (
            <Button variant="primary" size="lg" iconRight="ChevronRight" disabled={!canNext} onClick={() => go(1)}>{step === 'welcome' ? "Let's go" : 'Continue'}</Button>
          ) : (
            <Button variant="primary" size="lg" icon="Sparkles" loading={busy} onClick={finish}>{t('Start FoundyFit')}</Button>
          )}
        </div>
      </div>
    </div>
  );
}

function StepShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="pt-6">
      <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}
