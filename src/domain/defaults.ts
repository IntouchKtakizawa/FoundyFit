import { SCHEMA_VERSION, type Mascot, type UserProfile, type UserSettings, type WidgetId } from './types';

export const DEFAULT_WIDGETS: WidgetId[] = [
  'hero', 'quick', 'checkin', 'week', 'upcoming', 'mascot', 'challenges', 'recovery', 'recent',
  'achievements', 'calendar', 'milestones', 'distribution',
];

export function defaultSettings(now = Date.now()): UserSettings {
  return {
    id: 'settings',
    createdAt: now,
    updatedAt: now,
    schemaVersion: SCHEMA_VERSION,
    theme: 'system',
    units: 'metric',
    locale: 'system',
    language: 'system',
    weekStartsOn: 1,
    dashTheme: 'theme-classic',
    notifications: {
      enabled: true,
      browser: false,
      categories: { activity: true, workout: true, challenge: true, achievement: true, level: true, reward: true, report: true, recovery: true },
      quietHours: { enabled: true, start: '22:00', end: '07:00' },
      reminderLeadMin: 30,
      dailyReminder: { enabled: false, time: '18:00' },
    },
    accessibility: { motion: 'system', fontScale: 'md', highContrast: false },
    dashboard: { order: [...DEFAULT_WIDGETS], hidden: [] },
  };
}

export function defaultProfile(now = Date.now()): UserProfile {
  return {
    id: 'me',
    createdAt: now,
    updatedAt: now,
    schemaVersion: SCHEMA_VERSION,
    displayName: '',
    avatar: 'fox',
    preferredActivities: [],
    goals: [],
    titleId: 'title-fresh-starter',
    frameId: 'frame-none',
  };
}

export function defaultMascot(now = Date.now()): Mascot {
  return {
    id: 'mascot',
    createdAt: now,
    updatedAt: now,
    schemaVersion: SCHEMA_VERSION,
    name: 'Foundy',
    color: 'orange',
    equipped: { head: 'head-sweatband', background: 'bg-park', celebration: 'cel-confetti' },
  };
}

export function stamp<T extends object>(rec: T, now = Date.now()): T & { createdAt: number; updatedAt: number; schemaVersion: number } {
  const created = (rec as { createdAt?: number }).createdAt;
  return { ...rec, createdAt: created ?? now, updatedAt: now, schemaVersion: SCHEMA_VERSION };
}
