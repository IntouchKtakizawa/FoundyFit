import { t as tr } from '@/i18n';
// Progress engine: after any change, evaluates derived rewards (first-time
// activities, recovery days, challenges, achievements, season tiers, levels).
// Every award uses a deterministic key, so running this twice is harmless.
import { repos } from '@/data';
import { buildStats, type DataSnapshot } from '@/domain/stats';
import { ACHIEVEMENTS } from '@/domain/catalog/achievements';
import { categoryMeta } from '@/domain/catalog/activities';
import { challengeProgress } from '@/domain/challenges';
import { COIN_RULES, SEASON_TIERS, XP_RULES, levelFromXp, seasonName, LEVEL_TITLES } from '@/domain/xp';
import { monthKey, todayKey } from '@/lib/date';
import { notify } from './notify';
import { useUi } from '@/store/ui';
import { db } from '@/data/db';

export async function loadSnapshot(): Promise<DataSnapshot> {
  const r = repos;
  const [activities, workouts, templates, customExercises, wellness, challenges, milestones, ledger, unlocks, inventory, mascot, settings] = await Promise.all([
    r.activities.list(), r.workouts.list(), r.templates.list(), r.exercises.list(), r.wellness.list(), r.challenges.list(),
    r.milestones.list(), r.rewards.ledger(), r.achievements.list(), r.rewards.inventory(), r.mascot.get(), r.settings.get(),
  ]);
  return { activities, workouts, templates, customExercises, wellness, challenges, milestones, ledger, unlocks, inventory, mascot, settings };
}

let chain: Promise<void> = Promise.resolve();

/** Serialised so concurrent actions never race each other. */
export function syncProgress(opts: { quiet?: boolean } = {}): Promise<void> {
  chain = chain.then(() => runSync(opts)).catch((e) => console.error('[FoundyFit] progress sync failed', e));
  return chain;
}

async function runSync({ quiet }: { quiet?: boolean }) {
  const today = todayKey();
  const ui = useUi.getState();
  let snap = await loadSnapshot();
  const weekStartsOn = snap.settings?.weekStartsOn ?? 1;
  let stats = buildStats(snap, today, weekStartsOn);

  // First time trying each kind of activity.
  for (const c of stats.activeCompleted) {
    const e = await repos.rewards.award({ key: `newcat:${c.category}`, kind: 'new_activity', label: `Tried something new: ${categoryMeta(c.category).label}`, xp: XP_RULES.newActivity, coins: COIN_RULES.newActivity, refId: c.category }, today);
    if (e && !quiet) ui.toast({ title: tr('New activity unlocked: {name}', { name: tr(categoryMeta(c.category).label) }), body: e.xp ? `+${e.xp} XP` : tr('Daily XP limit reached'), tone: 'xp', icon: 'Sparkles' });
  }

  // Recovery days recorded through check-ins.
  for (const w of snap.wellness.filter((x) => x.isRestDay)) {
    await repos.rewards.award({ key: `recovery:${w.date}`, kind: 'recovery', label: 'Recovery day recorded', xp: XP_RULES.recovery, coins: COIN_RULES.recovery, refId: w.date }, today);
  }

  // Challenges.
  for (const ch of snap.challenges.filter((c) => c.status === 'active')) {
    const prog = challengeProgress(ch, { completed: stats.completed, workouts: snap.workouts, wellness: snap.wellness });
    if (prog.done) {
      await repos.challenges.put({ ...ch, status: 'completed', completedAt: Date.now(), updatedAt: Date.now() });
      const e = await repos.rewards.award({ key: `challenge:${ch.id}`, kind: 'challenge', label: `Challenge complete: ${ch.title}`, xp: ch.rewardXp, coins: ch.rewardCoins, refId: ch.id }, today);
      if (e) {
        await notify(`n:challenge:${ch.id}`, 'challenge', tr('Challenge complete!'), tr('{title} · +{xp} XP, +{coins} coins', { title: tr(ch.title), xp: e.xp, coins: e.coins }), '/challenges');
        if (!quiet) ui.celebrate({ kind: 'challenge', title: tr(ch.title), subtitle: tr('Challenge complete'), icon: ch.icon, xp: e.xp, coins: e.coins });
      }
    } else if (ch.endDate < today) {
      await repos.challenges.put({ ...ch, status: 'ended', updatedAt: Date.now() });
    }
  }

  // Achievements (a few passes: unlocking one can grant XP that unlocks another).
  for (let pass = 0; pass < 3; pass++) {
    snap = await loadSnapshot();
    stats = buildStats(snap, today, weekStartsOn);
    const have = new Set(snap.unlocks.map((u) => u.id));
    let changed = false;
    for (const a of ACHIEVEMENTS) {
      if (have.has(a.id)) continue;
      const pr = a.progress(stats);
      if (pr.current < pr.target) continue;
      if (!(await repos.achievements.unlock(a.id, Date.now()))) continue;
      changed = true;
      const e = await repos.rewards.award({ key: `achievement:${a.id}`, kind: 'achievement', label: `Achievement: ${a.name}`, xp: a.xp, coins: a.coins, refId: a.id }, today);
      await notify(`n:achievement:${a.id}`, 'achievement', tr('Achievement unlocked: {name}', { name: tr(a.name) }), tr('{title} · +{xp} XP, +{coins} coins', { title: tr(a.description), xp: e?.xp ?? 0, coins: e?.coins ?? 0 }), '/achievements');
      if (!quiet) ui.celebrate({ kind: 'achievement', title: tr(a.name), subtitle: tr(a.description), icon: a.icon, xp: e?.xp, coins: e?.coins, rarity: a.rarity });
    }
    if (!changed) break;
  }

  // Monthly season tiers.
  const month = monthKey(today);
  const ledger = await repos.rewards.ledger();
  const seasonXp = ledger.filter((e) => monthKey(e.dateKey) === month).reduce((s, e) => s + e.xp, 0);
  for (const tier of SEASON_TIERS) {
    if (seasonXp < tier.xp) break;
    const e = await repos.rewards.award({ key: `season:${month}:${tier.id}`, kind: 'season', label: `${seasonName(month)} · ${tier.name} tier`, xp: 0, coins: tier.coins, refId: month }, today);
    if (e) {
      await notify(`n:season:${month}:${tier.id}`, 'reward', tr('{tier} season tier reached', { tier: tr(tier.name) }), `${tr(seasonName(month))} · +${e.coins} FoundyCoins`, '/rewards');
      if (!quiet) ui.celebrate({ kind: 'season', title: tr('{tier} tier', { tier: tr(tier.name) }), subtitle: tr(seasonName(month)), icon: 'Medal', coins: e.coins });
    }
  }

  // Level-ups.
  const totalXp = ledger.reduce((s, e) => s + e.xp, 0);
  const level = levelFromXp(totalXp);
  const metaRow = await db.meta.get('lastLevel');
  const last = typeof metaRow?.value === 'number' ? metaRow.value : 1;
  if (level > last) {
    await db.meta.put({ key: 'lastLevel', value: level });
    const title = [...LEVEL_TITLES].reverse().find((t) => level >= t.level && t.level > last);
    await notify(`n:level:${level}`, 'level', tr('Level {n}!', { n: level }), title ? tr('New title unlocked: {name}', { name: tr(title.name) }) : tr('Keep moving, keep smiling.'), '/achievements');
    if (!quiet) ui.celebrate({ kind: 'level', title: tr('Level {n}', { n: level }), subtitle: title ? tr('New title: {name}', { name: tr(title.name) }) : tr('You levelled up!'), icon: 'TrendingUp' });
  } else if (!metaRow) {
    await db.meta.put({ key: 'lastLevel', value: level });
  }
}
