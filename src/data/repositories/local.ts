import { liveQuery, type Table } from 'dexie';
import { db as defaultDb, type FoundyDB } from '../db';
import type { AwardRequest, DataSource, PurchaseResult, Repositories } from './types';
import { SCHEMA_VERSION, type LedgerEntry } from '@/domain/types';
import { CAPPED_KINDS, DAILY_COIN_CAP, DAILY_XP_CAP, applyCap } from '@/domain/xp';
import { defaultMascot, defaultSettings } from '@/domain/defaults';
import { uid } from '@/lib/id';

function crud<T extends { id: string }>(table: Table<T, string>) {
  return {
    get: (id: string) => table.get(id),
    list: () => table.toArray(),
    put: async (item: T) => { await table.put(item); return item; },
    delete: (id: string) => table.delete(id),
  };
}

export function createLocalRepositories(db: FoundyDB = defaultDb): Repositories {
  return {
    profile: {
      get: () => db.profile.get('me'),
      save: async (p) => { await db.profile.put(p); return p; },
    },
    settings: {
      get: async () => (await db.settings.get('settings')) ?? defaultSettings(),
      save: async (s) => { await db.settings.put(s); return s; },
    },
    activities: {
      ...crud(db.activities),
      byWorkout: (workoutId) => db.activities.where('workoutId').equals(workoutId).first(),
    },
    workouts: {
      ...crud(db.workouts),
      active: () => db.workouts.where('status').equals('active').first(),
    },
    templates: crud(db.templates),
    exercises: crud(db.exercises),
    wellness: {
      ...crud(db.wellness),
      byDate: (date) => db.wellness.where('date').equals(date).first(),
    },
    challenges: {
      ...crud(db.challenges),
      byPeriod: (templateId, periodKey) => db.challenges.where('periodKey').equals(periodKey).and((c) => c.templateId === templateId).first(),
    },
    achievements: {
      list: () => db.unlocks.toArray(),
      unlock: (id, at) => db.transaction('rw', db.unlocks, async () => {
        if (await db.unlocks.get(id)) return false;
        await db.unlocks.add({ id, unlockedAt: at, schemaVersion: SCHEMA_VERSION });
        return true;
      }),
    },
    rewards: {
      ledger: () => db.ledger.toArray(),
      award: (req: AwardRequest, today) => db.transaction('rw', db.ledger, async () => {
        if (await db.ledger.get(req.key)) return null;
        let xp = Math.max(0, Math.round(req.xp));
        let coins = Math.max(0, Math.round(req.coins));
        let capped = false;
        if (CAPPED_KINDS.includes(req.kind)) {
          const todays = await db.ledger.where('dateKey').equals(today).toArray();
          const used = todays.filter((e) => CAPPED_KINDS.includes(e.kind));
          const usedXp = used.reduce((s, e) => s + e.xp, 0);
          const usedCoins = used.reduce((s, e) => s + e.coins, 0);
          const grantedXp = applyCap(xp, usedXp, DAILY_XP_CAP);
          const grantedCoins = applyCap(coins, usedCoins, DAILY_COIN_CAP);
          capped = grantedXp < xp || grantedCoins < coins;
          xp = grantedXp;
          coins = grantedCoins;
        }
        const entry: LedgerEntry = {
          id: req.key, kind: req.kind, label: req.label, xp, coins, requestedXp: Math.round(req.xp),
          dateKey: today, createdAt: Date.now(), refId: req.refId, capped, schemaVersion: SCHEMA_VERSION,
        };
        await db.ledger.add(entry);
        return entry;
      }),
      purchases: () => db.purchases.toArray(),
      inventory: () => db.inventory.toArray(),
      grant: async (itemId, source) => {
        await db.transaction('rw', db.inventory, async () => {
          if (!(await db.inventory.get(itemId))) await db.inventory.add({ id: itemId, acquiredAt: Date.now(), source, schemaVersion: SCHEMA_VERSION });
        });
      },
      balance: async () => balanceOf(db),
      buy: (itemId, label, price, opts) => db.transaction('rw', db.ledger, db.purchases, db.inventory, async (): Promise<PurchaseResult> => {
        const balance = await balanceOf(db);
        if (!Number.isFinite(price) || price < 0 || Math.round(price) !== price) return { ok: false, reason: 'invalid', balance };
        if (opts.addToInventory && (await db.inventory.get(itemId))) return { ok: false, reason: 'owned', balance };
        if (price > balance) return { ok: false, reason: 'insufficient', balance };
        const purchase = { id: uid('buy'), itemId, label, price, createdAt: Date.now(), schemaVersion: SCHEMA_VERSION };
        await db.purchases.add(purchase);
        if (opts.addToInventory) await db.inventory.add({ id: itemId, acquiredAt: Date.now(), source: 'purchase', schemaVersion: SCHEMA_VERSION });
        return { ok: true, purchase, balance: balance - price };
      }),
    },
    personalRewards: crud(db.rewards),
    milestones: crud(db.milestones),
    mascot: {
      get: async () => (await db.mascot.get('mascot')) ?? defaultMascot(),
      save: async (m) => { await db.mascot.put(m); return m; },
    },
    notifications: {
      list: () => db.notifications.orderBy('createdAt').reverse().toArray(),
      add: (n) => db.transaction('rw', db.notifications, async () => {
        if (await db.notifications.get(n.id)) return false;
        await db.notifications.add(n);
        return true;
      }),
      markRead: async (id) => { await db.notifications.update(id, { read: true }); },
      markAllRead: async () => { await db.notifications.toCollection().modify({ read: true }); },
      clear: async () => { await db.notifications.clear(); },
    },
  };
}

async function balanceOf(db: FoundyDB): Promise<number> {
  const [ledger, purchases] = await Promise.all([db.ledger.toArray(), db.purchases.toArray()]);
  return ledger.reduce((s, e) => s + e.coins, 0) - purchases.reduce((s, p) => s + p.price, 0);
}

export function createLocalDataSource(db: FoundyDB = defaultDb): DataSource {
  const repos = createLocalRepositories(db);
  return {
    kind: 'local',
    repos,
    observe(query, onValue, onError) {
      const sub = liveQuery(() => query(repos)).subscribe({ next: onValue, error: (e) => onError?.(e) });
      return () => sub.unsubscribe();
    },
  };
}
