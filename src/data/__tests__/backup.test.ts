import { describe, it, expect } from 'vitest';
import { db } from '../db';
import { repos } from '../index';
import { exportBackup, importBackup, resetAllData, validateBackup } from '../backup';
import { SCHEMA_VERSION } from '@/domain/types';

describe('backup round trip', () => {
  it('exports, validates, resets and restores every table and the coin balance', async () => {
    const t = Date.now();
    await repos.activities.put({ id: 'a1', name: 'Run', category: 'running', date: '2026-12-01', durationMin: 30, completedOn: ['2026-12-01'], skippedOn: [], createdAt: t, updatedAt: t, schemaVersion: SCHEMA_VERSION });
    await repos.wellness.put({ id: 'w1', date: '2026-12-01', energy: 4, createdAt: t, updatedAt: t, schemaVersion: SCHEMA_VERSION });
    await repos.rewards.award({ key: 'welcome', kind: 'welcome', label: 'w', xp: 0, coins: 100 }, '2026-12-01');
    await repos.rewards.award({ key: 'activity:a1:2026-12-01', kind: 'activity', label: 'run', xp: 30, coins: 5 }, '2026-12-01');
    expect((await repos.rewards.buy('head-cap', 'Cap', 60, { addToInventory: true })).ok).toBe(true);
    const balance = await repos.rewards.balance();

    const file = JSON.parse(JSON.stringify(await exportBackup('test')));
    const res = validateBackup(file);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    await resetAllData();
    expect(await db.activities.count()).toBe(0);
    expect(await repos.rewards.balance()).toBe(0);

    await importBackup(res.backup);
    expect(await db.activities.count()).toBe(1);
    expect(await db.wellness.count()).toBe(1);
    expect(await db.ledger.count()).toBe(2);
    expect(await db.inventory.count()).toBe(1);
    expect(await repos.rewards.balance()).toBe(balance);
    expect(balance).toBe(45);
  });
});
