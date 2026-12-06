import { describe, it, expect, beforeEach } from 'vitest';
import { FoundyDB } from '../db';
import { createLocalRepositories } from '../repositories/local';
import { validateBackup, BACKUP_FORMAT } from '../backup';

let n = 0;
let repos: ReturnType<typeof createLocalRepositories>;
beforeEach(() => { repos = createLocalRepositories(new FoundyDB(`test-${n++}`)); });

describe('reward ledger', () => {
  it('is idempotent per key (complete → uncomplete → complete never re-awards)', async () => {
    const req = { key: 'activity:a1:2026-12-06', kind: 'activity' as const, label: 'x', xp: 30, coins: 5 };
    expect(await repos.rewards.award(req, '2026-12-06')).not.toBeNull();
    expect(await repos.rewards.award(req, '2026-12-06')).toBeNull();
    const ledger = await repos.rewards.ledger();
    expect(ledger).toHaveLength(1);
    expect(ledger[0].xp).toBe(30);
  });
  it('caps participation XP per day but not achievements', async () => {
    for (let i = 0; i < 8; i++) await repos.rewards.award({ key: `activity:${i}`, kind: 'activity', label: 'x', xp: 30, coins: 5 }, '2026-12-06');
    const total = (await repos.rewards.ledger()).reduce((s, e) => s + e.xp, 0);
    expect(total).toBe(150);
    await repos.rewards.award({ key: 'achievement:first-steps', kind: 'achievement', label: 'x', xp: 25, coins: 10 }, '2026-12-06');
    expect((await repos.rewards.ledger()).reduce((s, e) => s + e.xp, 0)).toBe(175);
    // A new day has a fresh allowance.
    const next = await repos.rewards.award({ key: 'activity:next', kind: 'activity', label: 'x', xp: 30, coins: 5 }, '2026-12-07');
    expect(next?.xp).toBe(30);
  });
});

describe('FoundyCoins', () => {
  it('rejects purchases that would make the balance negative', async () => {
    await repos.rewards.award({ key: 'welcome', kind: 'welcome', label: 'w', xp: 0, coins: 50 }, '2026-12-06');
    const fail = await repos.rewards.buy('head-crown', 'Crown', 400, { addToInventory: true });
    expect(fail).toMatchObject({ ok: false, reason: 'insufficient' });
    expect(await repos.rewards.balance()).toBe(50);
  });
  it('rejects buying an owned item twice and invalid prices', async () => {
    await repos.rewards.award({ key: 'welcome', kind: 'welcome', label: 'w', xp: 0, coins: 200 }, '2026-12-06');
    expect(await repos.rewards.buy('head-cap', 'Cap', 60, { addToInventory: true })).toMatchObject({ ok: true, balance: 140 });
    expect(await repos.rewards.buy('head-cap', 'Cap', 60, { addToInventory: true })).toMatchObject({ ok: false, reason: 'owned' });
    expect(await repos.rewards.buy('x', 'x', -10, { addToInventory: false })).toMatchObject({ ok: false, reason: 'invalid' });
    expect(await repos.rewards.balance()).toBe(140);
  });
});

describe('backup validation', () => {
  it('rejects foreign files and future schemas', () => {
    expect(validateBackup({ hello: 1 }).ok).toBe(false);
    expect(validateBackup({ format: BACKUP_FORMAT, schemaVersion: 99, tables: {} }).ok).toBe(false);
  });
  it('drops rows with invalid dates or negative rewards', () => {
    const r = validateBackup({
      format: BACKUP_FORMAT, schemaVersion: 1, tables: {
        activities: [{ id: 'a', name: 'ok', date: '2026-12-01' }, { id: 'b', name: 'bad', date: 'nope' }],
        ledger: [{ id: 'l1', xp: 10, coins: 5 }, { id: 'l2', xp: -100, coins: 1 }],
        mystery: [{ id: 'z' }],
      },
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.backup.tables.activities).toHaveLength(1);
      expect((r.backup.tables.activities![0] as { completedOn: unknown }).completedOn).toEqual([]);
      expect(r.backup.tables.ledger).toHaveLength(1);
      expect(r.warnings.join(' ')).toMatch(/mystery/);
    }
  });
});
