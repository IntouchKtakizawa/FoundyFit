import { useMemo, useState } from 'react';
import type { Challenge, ChallengeMetric } from '@/domain/types';
import { currentOffers, challengeProgress, type ChallengeOffer } from '@/domain/challenges';
import { METRIC_LABELS } from '@/domain/catalog/challenges';
import { completedOccurrences } from '@/domain/stats';
import { useData, useSettings, useToday } from '@/hooks/useData';
import { Badge, Button, Card, ConfirmDialog, EmptyState, Modal, PageHeader, ProgressBar, cx } from '@/components/ui/primitives';
import { NumberInput, Select, Stepper, TextArea, TextInput, Toggle } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { Tabs, CoinAmount } from '@/components/gamification/Tabs';
import { createCustomChallenge, deleteChallenge, joinChallenge, leaveChallenge, updateChallenge } from '@/services/actions';
import { addDays, diffDays, formatDate, formatDateTime, type DateKey } from '@/lib/date';
import { useUi } from '@/store/ui';
import { t } from '@/i18n';

type Tab = 'active' | 'available' | 'custom' | 'history';

const PERIOD_LABEL: Record<Challenge['period'], string> = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', custom: 'Custom' };
const PERIOD_COLOR: Record<Challenge['period'], string> = { daily: '#F97316', weekly: '#6366F1', monthly: '#22C55E', custom: '#EC4899' };

function windowLabel(start: DateKey, end: DateKey) {
  if (start === end) return formatDate(start, { weekday: 'short', month: 'short', day: 'numeric' });
  return `${formatDate(start, { month: 'short', day: 'numeric' })} – ${formatDate(end, { month: 'short', day: 'numeric' })}`;
}

function daysLeftLabel(end: DateKey, today: DateKey) {
  const d = diffDays(end, today);
  if (d < 0) return t('Ended');
  if (d === 0) return t('Ends today');
  if (d === 1) return t('1 day left');
  return t('{days} days left', { days: d });
}

export default function Challenges() {
  const today = useToday();
  const settings = useSettings();
  const [tab, setTab] = useState<Tab>('active');
  const data = useData(async (r) => {
    const [challenges, activities, workouts, wellness] = await Promise.all([r.challenges.list(), r.activities.list(), r.workouts.list(), r.wellness.list()]);
    return { challenges, activities, workouts, wellness };
  });
  const challenges = data?.challenges ?? [];
  const active = challenges.filter((c) => c.status === 'active').sort((a, b) => a.endDate.localeCompare(b.endDate));
  const history = challenges.filter((c) => c.status !== 'active').sort((a, b) => b.updatedAt - a.updatedAt);
  const offers = useMemo(() => currentOffers(today, settings.weekStartsOn), [today, settings.weekStartsOn]);
  const inputs = useMemo(() => ({ completed: completedOccurrences(data?.activities ?? []), workouts: data?.workouts ?? [], wellness: data?.wellness ?? [] }), [data]);
  const joinedKey = new Set(challenges.filter((c) => c.status !== 'left' && c.templateId).map((c) => `${c.templateId}|${c.periodKey}`));
  const available = offers.filter((o) => !joinedKey.has(`${o.template.id}|${o.periodKey}`)).length;

  return (
    <div>
      <PageHeader
        eyebrow={t('Optional, adjustable, always kind')}
        title={t('Challenges')}
        subtitle={t('Pick the ones that fit your week. Change targets any time, or leave with no penalty.')}
        actions={<Button variant="primary" icon="Plus" onClick={() => setTab('custom')}>{t('Custom challenge')}</Button>}
      />
      <Tabs label={t('Challenge views')} value={tab} onChange={setTab} tabs={[
        { value: 'active', label: t('Active'), icon: 'Flag', count: active.length },
        { value: 'available', label: t('Available'), icon: 'Sparkles', count: available },
        { value: 'custom', label: t('Custom'), icon: 'Target' },
        { value: 'history', label: t('History'), icon: 'History', count: history.length },
      ]} />

      {!data ? null : tab === 'active' ? (
        active.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {active.map((c) => <ActiveCard key={c.id} c={c} today={today} progress={challengeProgress(c, inputs)} />)}
          </div>
        ) : (
          <Card className="card-pad">
            <EmptyState icon="Flag" title={t('No active challenges')} body={t('Challenges are completely optional. Browse a few gentle ones for today, this week or this month.')} action={<Button variant="primary" icon="Sparkles" onClick={() => setTab('available')}>{t('See available challenges')}</Button>} />
          </Card>
        )
      ) : tab === 'available' ? (
        <div className="space-y-6">
          {(['daily', 'weekly', 'monthly'] as const).map((p) => {
            const list = offers.filter((o) => o.template.period === p);
            return (
              <section key={p}>
                <div className="mb-3 flex items-baseline justify-between gap-2">
                  <h2 className="text-lg font-bold">{t(PERIOD_LABEL[p])}</h2>
                  {list[0] && <span className="text-xs text-subtle">{windowLabel(list[0].start, list[0].end)} · {daysLeftLabel(list[0].end, today)}</span>}
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((o) => <OfferCard key={o.template.id} offer={o} joined={joinedKey.has(`${o.template.id}|${o.periodKey}`)} progress={challengeProgress({ metric: o.template.metric, startDate: o.start, endDate: o.end, target: o.template.target }, inputs).current} />)}
                </div>
              </section>
            );
          })}
          <p className="text-xs text-subtle">{t('New daily, weekly and monthly challenges rotate in automatically. None of them involve weight loss, food restriction or pushing past your limits.')}</p>
        </div>
      ) : tab === 'custom' ? (
        <CustomForm today={today} onCreated={() => setTab('active')} />
      ) : history.length ? (
        <Card className="divide-y divide-border">
          {history.map((c) => <HistoryRow key={c.id} c={c} />)}
        </Card>
      ) : (
        <Card className="card-pad"><EmptyState icon="History" title={t('No challenge history yet')} body={t('Completed, ended and left challenges will show up here.')} /></Card>
      )}
    </div>
  );
}

function ActiveCard({ c, today, progress }: { c: Challenge; today: DateKey; progress: ReturnType<typeof challengeProgress> }) {
  const [edit, setEdit] = useState(false);
  const [target, setTarget] = useState(c.target);
  const [leave, setLeave] = useState(false);
  const unit = t(METRIC_LABELS[c.metric].unit);
  return (
    <Card className="card-pad flex flex-col">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl" style={{ background: `${PERIOD_COLOR[c.period]}1f`, color: PERIOD_COLOR[c.period] }}>
          <Icon name={c.icon} className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{t(c.title)}</h3>
            <Badge color={PERIOD_COLOR[c.period]}>{t(PERIOD_LABEL[c.period])}</Badge>
          </div>
          <p className="mt-0.5 text-sm text-muted">{t(c.description)}</p>
        </div>
      </div>
      <div className="mt-4">
        <div className="mb-1.5 flex items-baseline justify-between text-sm">
          <span><span className="num text-lg font-bold">{progress.current}</span><span className="text-muted"> / {c.target} {unit}</span></span>
          <span className="text-xs text-subtle">{daysLeftLabel(c.endDate, today)}</span>
        </div>
        <ProgressBar value={progress.current} max={c.target} tone={progress.done ? 'go' : 'brand'} label={t('{title} progress', { title: t(c.title) })} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-iris-soft px-2 py-0.5 font-semibold text-iris-ink">+{c.rewardXp} XP</span>
        <span className="rounded-full bg-sunken px-2 py-0.5"><CoinAmount value={c.rewardCoins} /></span>
        <span className="text-subtle">{windowLabel(c.startDate, c.endDate)}</span>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <Button size="sm" variant="ghost" icon="Pencil" onClick={() => { setTarget(c.target); setEdit(true); }}>{t('Adjust target')}</Button>
        <Button size="sm" variant="ghost" icon={c.reminder ? 'BellRing' : 'BellOff'} onClick={() => updateChallenge(c, { reminder: !c.reminder })} aria-pressed={!!c.reminder}>
          {c.reminder ? t('Reminder on') : t('Reminder off')}
        </Button>
        <Button size="sm" variant="ghost" icon="X" className="ml-auto" onClick={() => setLeave(true)}>{t('Leave')}</Button>
      </div>
      <Modal open={edit} onClose={() => setEdit(false)} title={t('Adjust target')} size="sm" description={t("Make it fit your week. Progress you've made still counts.")}
        footer={<><Button onClick={() => setEdit(false)}>{t('Cancel')}</Button><Button variant="primary" onClick={async () => { await updateChallenge(c, { target }); setEdit(false); }}>{t('Save')}</Button></>}>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted">{t(METRIC_LABELS[c.metric].label)}</span>
          <Stepper label={t('Target')} value={target} onChange={setTarget} min={1} max={c.metric === 'active_minutes' ? 600 : 60} step={c.metric === 'active_minutes' ? 5 : 1} suffix={unit} />
        </div>
      </Modal>
      <ConfirmDialog open={leave} onClose={() => setLeave(false)} title={t('Leave this challenge?')} confirmLabel={t('Leave challenge')} tone="primary"
        body={<p>{t('No penalty and no lost XP. Life happens. You can always pick up another challenge when it suits you.')}</p>}
        onConfirm={async () => { await leaveChallenge(c); useUi.getState().toast({ title: t('Challenge left'), body: t('No worries. Rest and come back whenever.'), tone: 'success', icon: 'Check' }); }} />
    </Card>
  );
}

function OfferCard({ offer, joined, progress }: { offer: ChallengeOffer; joined: boolean; progress: number }) {
  const tpl = offer.template;
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState(tpl.target);
  const [reminder, setReminder] = useState(false);
  const [busy, setBusy] = useState(false);
  const color = PERIOD_COLOR[tpl.period];
  const unit = t(METRIC_LABELS[tpl.metric].unit);
  const min = tpl.minTarget ?? 1, max = tpl.maxTarget ?? 99;
  const step = tpl.metric === 'active_minutes' ? 5 : 1;
  return (
    <Card className={cx('card-pad flex flex-col', joined && 'opacity-80')}>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `${color}1f`, color }}><Icon name={tpl.icon} className="h-5 w-5" /></span>
        <div className="min-w-0">
          <h3 className="font-semibold leading-snug">{t(tpl.title)}</h3>
          <p className="mt-0.5 text-sm text-muted">{t(tpl.description)}</p>
        </div>
      </div>
      <div className="mt-auto pt-4">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-iris-soft px-2 py-0.5 font-semibold text-iris-ink">+{offer.rewardXp} XP</span>
          <span className="rounded-full bg-sunken px-2 py-0.5"><CoinAmount value={offer.rewardCoins} /></span>
          {progress > 0 && !joined && <span className="text-subtle">{t('Already {progress} {unit} in', { progress, unit })}</span>}
        </div>
        {joined ? (
          <div className="flex items-center gap-2 text-sm font-semibold text-go-ink"><Icon name="CheckCircle2" className="h-4 w-4" />{t('Joined')}</div>
        ) : (
          <Button variant="soft" size="sm" icon="Plus" className="w-full" onClick={() => { setTarget(tpl.target); setOpen(true); }}>{t('Join')}</Button>
        )}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={t(tpl.title)} size="sm" description={`${t(tpl.description)} ${windowLabel(offer.start, offer.end)}`}
        footer={<><Button onClick={() => setOpen(false)}>{t('Cancel')}</Button><Button variant="primary" icon="Flag" loading={busy} onClick={async () => { setBusy(true); try { await joinChallenge(offer, target, reminder); setOpen(false); } finally { setBusy(false); } }}>{t('Join challenge')}</Button></>}>
        <div className="space-y-4">
          <div>
            <p className="label">{t('Your target')}</p>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-muted">{t(METRIC_LABELS[tpl.metric].label)}</span>
              <Stepper label={t('Target')} value={target} onChange={setTarget} min={min} max={max} step={step} suffix={unit} />
            </div>
            <p className="mt-2 text-xs text-subtle">{t('Adjust it to your circumstances: anywhere from {min} to {max} {unit}. You can change it later too.', { min, max, unit })}</p>
          </div>
          <Toggle checked={reminder} onChange={setReminder} label={t('Remind me on the last day')} description={t('Only while FoundyFit is open.')} />
        </div>
      </Modal>
    </Card>
  );
}

function CustomForm({ today, onCreated }: { today: DateKey; onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [metric, setMetric] = useState<ChallengeMetric>('activities_completed');
  const [target, setTarget] = useState<number | undefined>(5);
  const [start, setStart] = useState<DateKey>(today);
  const [end, setEnd] = useState<DateKey>(addDays(today, 13));
  const [reminder, setReminder] = useState(false);
  const [busy, setBusy] = useState(false);
  const valid = title.trim().length > 0 && (target ?? 0) >= 1 && !!start && !!end && end >= start;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <Card className="card-pad">
        <h2 className="mb-4 text-lg font-bold">{t('Create your own challenge')}</h2>
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          if (!valid) return;
          setBusy(true);
          try {
            await createCustomChallenge({ title, description, metric, target: target ?? 1, startDate: start, endDate: end, reminder });
            useUi.getState().toast({ title: t('Challenge created'), body: title, tone: 'success', icon: 'Target' });
            setTitle(''); setDescription('');
            onCreated();
          } finally { setBusy(false); }
        }}>
          <TextInput label={t('Title')} placeholder={t('e.g. Weekend walks with the dog')} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} required />
          <TextArea label={t('Description (optional)')} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder={t('Why does this matter to you?')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label={t('What to count')} value={metric} onChange={(e) => setMetric(e.target.value as ChallengeMetric)}>
              {(Object.keys(METRIC_LABELS) as ChallengeMetric[]).map((m) => <option key={m} value={m}>{t(METRIC_LABELS[m].label)}</option>)}
            </Select>
            <NumberInput label={t('Target')} value={target} onChange={setTarget} min={1} max={metric === 'active_minutes' ? 6000 : 365} suffix={t(METRIC_LABELS[metric].unit)} />
            <TextInput label={t('Starts')} type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
            <TextInput label={t('Ends')} type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} required />
          </div>
          <Toggle checked={reminder} onChange={setReminder} label={t('Remind me on the last day')} />
          <div className="flex justify-end">
            <Button type="submit" variant="primary" icon="Target" loading={busy} disabled={!valid}>{t('Create challenge')}</Button>
          </div>
        </form>
      </Card>
      <Card className="card-pad h-fit bg-brand-soft/40">
        <p className="eyebrow">{t('Tips for a good challenge')}</p>
        <ul className="mt-3 space-y-3 text-sm text-muted">
          <li className="flex gap-2"><Icon name="Smile" className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{t("Choose something you'll enjoy, not something you dread.")}</li>
          <li className="flex gap-2"><Icon name="Scale" className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{t('Leave room for rest. Recovery days can be a challenge too.')}</li>
          <li className="flex gap-2"><Icon name="Target" className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{t('Start small. You can raise the target later.')}</li>
        </ul>
        <p className="mt-4 text-xs text-subtle">{t('Custom challenges reward +60 XP and 15 FoundyCoins when completed.')}</p>
      </Card>
    </div>
  );
}

function HistoryRow({ c }: { c: Challenge }) {
  const [del, setDel] = useState(false);
  const status = c.status === 'completed' ? { label: t('Completed'), color: '#16A34A', icon: 'CheckCircle2' } : c.status === 'left' ? { label: t('Left'), color: '#64748B', icon: 'X' } : { label: t('Ended'), color: '#64748B', icon: 'Clock' };
  return (
    <div className="flex items-center gap-3 p-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `${status.color}1a`, color: status.color }}><Icon name={c.status === 'completed' ? c.icon : status.icon} className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-semibold">{t(c.title)}</p>
          <Badge color={status.color}>{status.label}</Badge>
          <Badge>{t(PERIOD_LABEL[c.period])}</Badge>
        </div>
        <p className="mt-0.5 text-xs text-subtle">
          {windowLabel(c.startDate, c.endDate)}
          {c.completedAt ? ` · ${t('completed {when}', { when: formatDateTime(c.completedAt) })} · +${c.rewardXp} XP` : ''}
        </p>
      </div>
      <Button size="icon" variant="ghost" icon="Trash2" aria-label={t('Delete {title} from history', { title: t(c.title) })} onClick={() => setDel(true)} />
      <ConfirmDialog open={del} onClose={() => setDel(false)} title={t('Remove from history?')} confirmLabel={t('Remove')}
        body={<p>{t('“{title}” will be removed from your challenge history. Any XP and coins you earned are kept.', { title: t(c.title) })}</p>}
        onConfirm={() => deleteChallenge(c.id)} />
    </div>
  );
}
