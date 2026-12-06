import Dexie, { type Table } from 'dexie';
import type {
  AchievementUnlock, Activity, AppNotification, Challenge, CustomExercise, InventoryItem, LedgerEntry, Mascot,
  Milestone, Purchase, Reward, UserProfile, UserSettings, WellnessEntry, Workout, WorkoutTemplate,
} from '@/domain/types';

/**
 * The local IndexedDB database. Only the repositories in ./repositories touch
 * this class; the UI talks to repository interfaces so a cloud implementation
 * can replace it without UI changes.
 */
export class FoundyDB extends Dexie {
  profile!: Table<UserProfile, string>;
  settings!: Table<UserSettings, string>;
  activities!: Table<Activity, string>;
  workouts!: Table<Workout, string>;
  templates!: Table<WorkoutTemplate, string>;
  exercises!: Table<CustomExercise, string>;
  wellness!: Table<WellnessEntry, string>;
  challenges!: Table<Challenge, string>;
  unlocks!: Table<AchievementUnlock, string>;
  ledger!: Table<LedgerEntry, string>;
  purchases!: Table<Purchase, string>;
  inventory!: Table<InventoryItem, string>;
  mascot!: Table<Mascot, string>;
  rewards!: Table<Reward, string>;
  milestones!: Table<Milestone, string>;
  notifications!: Table<AppNotification, string>;
  meta!: Table<{ key: string; value: unknown }, string>;

  constructor(name = 'foundyfit') {
    super(name);
    // Version 1 — FoundyFit 1.0 "The Foundation Update".
    // Future schema changes add `this.version(2).stores({...}).upgrade(tx => ...)`.
    this.version(1).stores({
      profile: 'id',
      settings: 'id',
      activities: 'id, date, category, workoutId, updatedAt',
      workouts: 'id, date, status, startedAt',
      templates: 'id, name, updatedAt',
      exercises: 'id, name',
      wellness: 'id, &date',
      challenges: 'id, status, period, periodKey, templateId',
      unlocks: 'id, unlockedAt',
      ledger: 'id, dateKey, kind, createdAt',
      purchases: 'id, itemId, createdAt',
      inventory: 'id',
      mascot: 'id',
      rewards: 'id, status',
      milestones: 'id',
      notifications: 'id, createdAt, read',
      meta: 'key',
    });
  }
}

export const db = new FoundyDB();

export const ALL_TABLES = [
  'profile', 'settings', 'activities', 'workouts', 'templates', 'exercises', 'wellness', 'challenges',
  'unlocks', 'ledger', 'purchases', 'inventory', 'mascot', 'rewards', 'milestones', 'notifications', 'meta',
] as const;
export type TableName = (typeof ALL_TABLES)[number];
