import { describe, it, expect } from 'vitest';
import { applyCap, levelFromXp, levelProgress, xpForLevel, activityXp, DAILY_XP_CAP } from '../xp';
import { ACHIEVEMENTS } from '../catalog/achievements';
import { CHALLENGE_TEMPLATES } from '../catalog/challenges';
import { SHOP_ITEMS } from '../catalog/shop';

describe('levels', () => {
  it('uses a smooth cumulative curve', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(100);
    expect(xpForLevel(3)).toBe(300);
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(99)).toBe(1);
    expect(levelFromXp(100)).toBe(2);
    expect(levelFromXp(4500)).toBe(10);
  });
  it('reports progress inside a level', () => {
    const p = levelProgress(150);
    expect(p.level).toBe(2);
    expect(p.into).toBe(50);
    expect(p.span).toBe(200);
  });
});

describe('daily cap', () => {
  it('never grants more than the remaining allowance and never goes negative', () => {
    expect(applyCap(30, 0, DAILY_XP_CAP)).toBe(30);
    expect(applyCap(30, 140, DAILY_XP_CAP)).toBe(10);
    expect(applyCap(30, 150, DAILY_XP_CAP)).toBe(0);
    expect(applyCap(30, 400, DAILY_XP_CAP)).toBe(0);
    expect(applyCap(-5, 0, DAILY_XP_CAP)).toBe(0);
  });
  it('uses the documented XP table', () => {
    expect(activityXp('running').xp).toBe(30);
    expect(activityXp('stretching').xp).toBe(20);
    expect(activityXp('rest').xp).toBe(30);
  });
});

describe('catalogs', () => {
  it('has at least 40 uniquely named achievements across all rarities', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    expect(new Set(ACHIEVEMENTS.map((a) => a.rarity))).toEqual(new Set(['common', 'uncommon', 'rare', 'epic', 'legendary']));
  });
  it('keeps challenge targets adjustable within sane bounds', () => {
    for (const t of CHALLENGE_TEMPLATES) {
      expect(t.target).toBeGreaterThanOrEqual(t.minTarget ?? 1);
      expect(t.target).toBeLessThanOrEqual(t.maxTarget ?? 999);
    }
  });
  it('has only non-negative whole-number prices', () => {
    for (const i of SHOP_ITEMS) expect(Number.isInteger(i.price) && i.price >= 0).toBe(true);
  });
});
