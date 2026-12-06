import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import type { Milestone, Rarity } from '@/domain/types';
import { ACHIEVEMENTS, RARITY_META, type AchievementDef } from '@/domain/catalog/achievements';
import { buildStats } from '@/domain/stats';
import { COIN_RULES, DAILY_COIN_CAP, DAILY_XP_CAP, LEVEL_TITLES, SEASON_TIERS, XP_RULES, levelProgress, seasonName } from '@/domain/xp';
import { useProfile, useSnapshot, useToday } from '@/hooks/useData';
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Modal, PageHeader, PageSkeleton, ProgressBar, ProgressRing, cx } from '@/components/ui/primitives';
import { NumberInput, Segmented, TextInput } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { CoinAmount } from '@/components/gamification/Tabs';
import { titleName } from '@/components/layout/Layout';
import { deleteMilestone, saveMilestone, saveProfile } from '@/services/actions';
import { formatDate, formatDateTime, monthKey, endOfMonth, diffDays } from '@/lib/date';

const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const CATEGORIES = ['Getting started', 'Variety', 'Consistency', 'Wellness', 'Milestones', 'Collection'] as const;

export default function Achievements() {
  const snap = useSnapshot();
  const profile = useProfile();
  const today = useToday();
  const [status, setStatus] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [rarity, setRarity] = useState<Rarity | 'all'>('all');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number] | 'all'>('all');

  const stats = useMemo(() => (snap ? buildStats(snap, today, snap.settings?.weekStartsOn ?? 1) : undefined), [snap, today]);
  if (!snap || !stats) return <PageSkeleton />;

  const unlocked = new Map(snap.unlocks.map((u) => [u.id, u.unlockedAt]));
  const totalXp = stats.totalXp;
  const lp = levelProgress(totalXp);
  const month = monthKey(today);
  const seasonXp = snap.ledger.filter((e) => monthKey(e.dateKey) === month).reduce((s, e) => s + e.xp, 0);
  const daysLeft = diffDays(endOfMonth(today), today);
  const nextTier = SEASON_TIERS.find((t) => seasonXp < t.xp);

  const list = ACHIEVEMENTS.filter((a) =>
    (status === 'all' || (status === 'unlocked' ? unlocked.has(a.id) : !unlocked.has(a.id))) &&
    (rarity === 'all' || a.rarity === rarity) &&
    (category === 'all' || a.category === category),
  ).sort((a, b) => Number(unlocked.has(b.id)) - Number(unlocked.has(a.id)) || RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Progress you can be proud of" title="Achievements & levels" subtitle={`${unlocked.size} of ${ACHIEVEMENTS.length} achievements unlocked. Earned XP is never taken away.`} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="card-pad lg:col-span-2">
          <div className="flex flex-wrap items-center gap-5">
            <ProgressRing value={lp.into} max={lp.span} size={96} stroke={9} color="rgb(var(--iris))" label={`Level ${lp.level}, ${Math.round(lp.pct * 100)}% to next level`}>
              <div className="text-center leading-none">
                <span className="block text-[10px] font-semibold uppercase text-subtle">Level</span>
                <span className="num text-3xl font-extrabold">{lp.level}</span>
              </div>
            </ProgressRing>
            <div className="min-w-0 flex-1">
              <p className="eyebrow">Current title</p>
              <p className="font-display text-2xl font-extrabold">{titleName(profile?.titleId)}</p>
              <div className="mt-3 flex items-baseline justify-between text-sm">
                <span className="num font-semibold">{totalXp.toLocaleString()} XP total</span>
                <span className="text-xs text-subtle">{(lp.next - totalXp).toLocaleString()} XP to level {lp.level + 1}</span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-sunken">
                <motion.div className="h-full rounded-full bg-gradient-to-r from-iris to-brand" initial={{ width: 0 }} animate={{ width: `${lp.pct * 100}%` }} transition={{ type: 'spring', stiffness: 80, damping: 18 }} />
              </div>
            </div>
          </div>
          <div className="mt-5 border-t border-border pt-4">
            <p className="label">Level titles</p>
            <div className="flex flex-wrap gap-2">
              {LEVEL_TITLES.map((t) => {
                const has = lp.level >= t.level;
                const on = profile?.titleId === t.id;
                return (
                  <button key={t.id} type="button" disabled={!has} onClick={() => saveProfile({ titleId: t.id })} aria-pressed={on}
                    title={has ? 'Equip this title' : `Unlocks at level ${t.level}`}
                    className={cx('chip', on && 'chip-on', !has && 'cursor-not-allowed opacity-60 hover:border-border hover:text-muted')}>
                    <Icon name={has ? (on ? 'Check' : 'Award') : 'Lock'} className="h-3.5 w-3.5" />
                    {t.name}
                    {!has && <span className="text-subtle">· Lv {t.level}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </Card>

        <Card className="card-pad">
          <CardHeader title={seasonName(month)} icon="Medal" subtitle={`Monthly season · ${daysLeft === 0 ? 'ends today' : `${daysLeft} days left`}`} />
          <p className="num text-2xl font-bold">{seasonXp.toLocaleString()} <span className="text-sm font-medium text-muted">season XP</span></p>
          <div className="mt-3 space-y-2.5">
            {SEASON_TIERS.map((t) => {
              const reached = seasonXp >= t.xp;
              return (
                <div key={t.id} className="flex items-center gap-3 text-sm">
                  <span className={cx('grid h-7 w-7 place-items-center rounded-full', reached ? 'bg-go text-white' : 'bg-sunken text-subtle')}><Icon name={reached ? 'Check' : 'Medal'} className="h-3.5 w-3.5" /></span>
                  <span className={cx('flex-1 font-medium', !reached && 'text-muted')}>{t.name}</span>
                  <span className="num text-xs text-subtle">{t.xp} XP</span>
                  <CoinAmount value={t.coins} className="text-xs" />
                </div>
              );
            })}
          </div>
          {nextTier && <div className="mt-4"><ProgressBar value={seasonXp} max={nextTier.xp} tone="iris" label="Progress to next season tier" /><p className="mt-1 text-xs text-subtle">{nextTier.xp - seasonXp} XP to {nextTier.name}</p></div>}
          <p className="mt-3 text-xs text-subtle">A new season starts every month. Past tiers stay yours.</p>
        </Card>
      </div>

      <Card className="card-pad">
        <CardHeader title="How XP works" icon="Sparkles" subtitle="Balanced participation earns the most. Rest days count too." />
        <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
          {[
            ['Complete a planned activity', XP_RULES.activity, COIN_RULES.activity],
            ['Complete a stretching or mobility session', XP_RULES.stretching, COIN_RULES.activity],
            ['Record a recovery day', XP_RULES.recovery, COIN_RULES.recovery],
            ['Complete a wellness check-in', XP_RULES.checkin, COIN_RULES.checkin],
            ['Try a new activity (first time)', XP_RULES.newActivity, COIN_RULES.newActivity],
            ['Complete a personal milestone', XP_RULES.milestone, COIN_RULES.milestone],
            ['Complete a daily challenge', XP_RULES.challenge.daily, COIN_RULES.challenge.daily],
            ['Complete a weekly challenge', XP_RULES.challenge.weekly, COIN_RULES.challenge.weekly],
            ['Complete a monthly challenge', XP_RULES.challenge.monthly, COIN_RULES.challenge.monthly],
            ['Unlock an achievement', '25–400', '10–150'],
          ].map(([label, xp, coins]) => (
            <div key={String(label)} className="flex items-center justify-between gap-3 border-b border-border/60 py-2 text-sm last:border-0">
              <span className="text-muted">{label}</span>
              <span className="flex shrink-0 items-center gap-3"><span className="num font-semibold text-iris-ink">+{xp} XP</span><span className="inline-flex items-center gap-1 text-xs"><Icon name="Coins" className="h-3.5 w-3.5 text-[#EAB308]" />{coins}</span></span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex gap-3 rounded-2xl bg-iris-soft/60 p-3 text-sm">
          <Icon name="ShieldCheck" className="mt-0.5 h-5 w-5 shrink-0 text-iris" />
          <p className="text-muted">Everyday activity XP is capped at <b className="text-fg">{DAILY_XP_CAP} XP</b> and <b className="text-fg">{DAILY_COIN_CAP} coins</b> per day, so there's no advantage in overdoing it. Logging the same thing twice never pays twice, and XP is never removed when you take a break.</p>
        </div>
      </Card>

      <Milestones milestones={snap.milestones} />

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">All achievements</h2>
          <Segmented size="sm" label="Status" value={status} onChange={setStatus} options={[{ value: 'all', label: 'All' }, { value: 'unlocked', label: `Unlocked (${unlocked.size})` }, { value: 'locked', label: 'Locked' }]} />
        </div>
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Filter by rarity">
          <button type="button" className={cx('chip', rarity === 'all' && 'chip-on')} onClick={() => setRarity('all')} aria-pressed={rarity === 'all'}>All rarities</button>
          {RARITIES.map((r) => {
            const total = ACHIEVEMENTS.filter((a) => a.rarity === r).length;
            const got = ACHIEVEMENTS.filter((a) => a.rarity === r && unlocked.has(a.id)).length;
            return (
              <button key={r} type="button" aria-pressed={rarity === r} onClick={() => setRarity(rarity === r ? 'all' : r)} className={cx('chip', rarity === r && 'chip-on')}>
                <span className="h-2 w-2 rounded-full" style={{ background: RARITY_META[r].color }} />
                {RARITY_META[r].label} <span className="num text-subtle">{got}/{total}</span>
              </button>
            );
          })}
        </div>
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          {(['all', ...CATEGORIES] as const).map((c) => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={cx('chip', category === c && 'chip-on')}>{c === 'all' ? 'All categories' : c}</button>
          ))}
        </div>
        {list.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((a) => <AchievementCard key={a.id} a={a} unlockedAt={unlocked.get(a.id)} progress={a.progress(stats)} />)}
          </div>
        ) : (
          <Card className="card-pad"><EmptyState icon="Search" title="Nothing matches these filters" body="Try a different rarity or category." /></Card>
        )}
      </section>
    </div>
  );
}

function AchievementCard({ a, unlockedAt, progress }: { a: AchievementDef; unlockedAt?: number; progress: { current: number; target: number } }) {
  const r = RARITY_META[a.rarity];
  const done = unlockedAt !== undefined;
  return (
    <Card as="article" className={cx('flex gap-3 p-4', !done && 'bg-surface/70')} aria-label={`${a.name}, ${r.label}, ${done ? 'unlocked' : 'locked'}`}>
      <div className="relative shrink-0">
        <span className={cx('grid h-14 w-14 place-items-center rounded-2xl', !done && 'grayscale')} style={{ background: `${r.color}${done ? '26' : '14'}`, color: done ? r.color : 'rgb(var(--subtle))' }}>
          <Icon name={a.icon} className="h-7 w-7" />
        </span>
        {!done && <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full border border-border bg-surface text-subtle"><Icon name="Lock" className="h-3 w-3" /></span>}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <h3 className={cx('font-semibold', !done && 'text-muted')}>{a.name}</h3>
          <Badge color={r.color}>{r.label}</Badge>
        </div>
        <p className="mt-0.5 text-xs text-muted">{a.description}</p>
        <div className="mt-2 flex items-center gap-3 text-[11px]">
          <span className="font-semibold text-iris-ink">+{a.xp} XP</span>
          <span className="inline-flex items-center gap-1 text-muted"><Icon name="Coins" className="h-3 w-3 text-[#EAB308]" />{a.coins}</span>
          {done && <span className="ml-auto text-subtle">Unlocked {formatDateTime(unlockedAt!)}</span>}
        </div>
        {!done && (
          <div className="mt-2">
            <ProgressBar value={progress.current} max={progress.target} height={6} label={`${a.name} progress`} />
            <p className="num mt-1 text-[11px] text-subtle">{progress.current} / {progress.target}</p>
          </div>
        )}
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- milestones
function Milestones({ milestones }: { milestones: Milestone[] }) {
  const [editing, setEditing] = useState<Milestone | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Milestone | null>(null);
  const sorted = [...milestones].sort((a, b) => Number(!!a.completedAt) - Number(!!b.completedAt) || b.updatedAt - a.updatedAt);
  const loc = useLocation();
  useEffect(() => {
    if (loc.hash === '#milestones') setTimeout(() => document.getElementById('milestones')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  }, [loc.hash]);
  return (
    <Card className="card-pad scroll-mt-20" id="milestones">
      <CardHeader title="Personal milestones" icon="Mountain" subtitle={`Your own goals, on your terms. Each one earns +${XP_RULES.milestone} XP when complete.`}
        action={<Button size="sm" variant="soft" icon="Plus" onClick={() => setEditing('new')}>New milestone</Button>} />
      {!sorted.length ? (
        <EmptyState icon="Mountain" title="No milestones yet" body="Something like “Walk 100 km this year”, “Learn to swim freestyle” or “Try 5 new classes”." action={<Button variant="primary" icon="Plus" onClick={() => setEditing('new')}>Add a milestone</Button>} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {sorted.map((m) => (
            <div key={m.id} className={cx('rounded-2xl border border-border p-4', !!m.completedAt && 'bg-go-soft/40')}>
              <div className="flex items-start gap-3">
                <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl', m.completedAt ? 'bg-go text-white' : 'bg-brand-soft text-brand-strong')}><Icon name={m.completedAt ? 'Check' : 'Mountain'} className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{m.title}</p>
                  <p className="num text-xs text-muted">{m.current} / {m.target} {m.unit}{m.completedAt ? ` · completed ${formatDate(toKey(m.completedAt), { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}</p>
                </div>
                <Button size="icon" variant="ghost" icon="Pencil" aria-label={`Edit ${m.title}`} onClick={() => setEditing(m)} />
                <Button size="icon" variant="ghost" icon="Trash2" aria-label={`Delete ${m.title}`} onClick={() => setDeleting(m)} />
              </div>
              <div className="mt-3"><ProgressBar value={m.current} max={m.target} tone={m.completedAt ? 'go' : 'brand'} label={`${m.title} progress`} /></div>
              {!m.completedAt && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" icon="Plus" onClick={() => saveMilestone({ ...m, current: m.current + 1 })}>1 {m.unit}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(m)}>Set value</Button>
                  <Button size="sm" variant="ghost" icon="Check" className="ml-auto text-go-ink" onClick={() => saveMilestone({ ...m, current: m.target })}>Mark complete</Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <MilestoneForm open={editing !== null} milestone={editing === 'new' ? undefined : editing ?? undefined} onClose={() => setEditing(null)} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete milestone?" confirmLabel="Delete"
        body={<p>“{deleting?.title}” will be removed. XP you already earned is kept.</p>} onConfirm={() => deleteMilestone(deleting!.id)} />
    </Card>
  );
}

function toKey(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function MilestoneForm({ open, milestone, onClose }: { open: boolean; milestone?: Milestone; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState<number | undefined>(10);
  const [unit, setUnit] = useState('sessions');
  const [current, setCurrent] = useState<number | undefined>(0);
  const [busy, setBusy] = useState(false);
  const [lastId, setLastId] = useState<string | null | undefined>(undefined);
  const key = open ? milestone?.id ?? 'new' : null;
  if (key !== lastId) {
    setLastId(key);
    if (open) { setTitle(milestone?.title ?? ''); setTarget(milestone?.target ?? 10); setUnit(milestone?.unit ?? 'sessions'); setCurrent(milestone?.current ?? 0); }
  }
  const valid = title.trim().length > 0 && (target ?? 0) >= 1;
  return (
    <Modal open={open} onClose={onClose} title={milestone ? 'Edit milestone' : 'New milestone'} size="sm"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!valid} onClick={async () => {
        setBusy(true);
        try { await saveMilestone({ id: milestone?.id, title, target: target ?? 1, unit: unit.trim() || 'times', current: current ?? 0, completedAt: milestone?.completedAt }); onClose(); } finally { setBusy(false); }
      }}>Save</Button></>}>
      <div className="space-y-4">
        <TextInput label="Milestone" placeholder="e.g. Swim 20 lengths without stopping" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
        <div className="grid grid-cols-2 gap-3">
          <NumberInput label="Target" value={target} onChange={setTarget} min={1} max={100000} />
          <TextInput label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={20} placeholder="km, sessions…" />
        </div>
        <NumberInput label="Progress so far" value={current} onChange={setCurrent} min={0} max={target ?? 100000} hint="Reaching the target completes the milestone." />
      </div>
    </Modal>
  );
}
