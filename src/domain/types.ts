// FoundyFit domain models. Every stored record carries a stable id, creation
// and update timestamps (epoch ms) and the schema version it was written with,
// so local data can be migrated and later synchronised to the cloud.
import type { DateKey } from '@/lib/date';
import type { Units } from '@/lib/units';

export const SCHEMA_VERSION = 1;

export interface BaseRecord {
  id: string;
  createdAt: number;
  updatedAt: number;
  schemaVersion: number;
}

// ---------------------------------------------------------------- profile
export type ActivityCategory =
  | 'gym'
  | 'walking'
  | 'running'
  | 'swimming'
  | 'cycling'
  | 'sports'
  | 'stretching'
  | 'mobility'
  | 'pe'
  | 'rest'
  | 'other';

export type GoalId =
  | 'consistency'
  | 'strength'
  | 'flexibility'
  | 'sports'
  | 'sleep'
  | 'balance'
  | 'wellbeing';

export interface UserProfile extends BaseRecord {
  id: 'me';
  displayName: string;
  avatar: string; // avatar preset id
  preferredActivities: ActivityCategory[];
  goals: GoalId[];
  titleId: string; // equipped title
  frameId?: string; // equipped profile decoration
  onboardedAt?: number;
}

// ---------------------------------------------------------------- calendar
export type RecurrenceFreq = 'daily' | 'weekly' | 'monthly';

export interface Recurrence {
  freq: RecurrenceFreq;
  interval: number; // every N days/weeks/months
  byWeekday?: number[]; // weekly only, 0 = Sunday
  until?: DateKey;
  count?: number;
}

/**
 * A calendar entry. One-off entries occur on `date`; recurring entries store
 * the rule and are expanded per view window. Completion is tracked per
 * occurrence date so checking one occurrence never checks them all.
 */
export interface Activity extends BaseRecord {
  name: string;
  category: ActivityCategory;
  date: DateKey; // first occurrence
  startTime?: string; // HH:mm
  durationMin: number;
  distanceKm?: number;
  rpe?: number; // perceived effort 1-10 (optional, never scored)
  notes?: string;
  color?: string;
  recurrence?: Recurrence;
  completedOn: DateKey[];
  skippedOn: DateKey[]; // occurrences removed from a series
  workoutId?: string; // set when created from a logged workout
  reminder?: boolean;
}

export interface Occurrence {
  activity: Activity;
  date: DateKey;
  completed: boolean;
  key: string; // `${activity.id}:${date}`
}

// ---------------------------------------------------------------- workouts
export type ExerciseCategory = 'strength' | 'bodyweight' | 'cardio' | 'stretching' | 'mobility' | 'sport';
export type MuscleGroup =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'core'
  | 'glutes' | 'quads' | 'hamstrings' | 'calves' | 'full_body' | 'cardio';
export type Equipment = 'barbell' | 'dumbbell' | 'kettlebell' | 'machine' | 'cable' | 'bodyweight' | 'band' | 'cardio_machine' | 'other';
export type TrackingType = 'weight_reps' | 'reps' | 'duration' | 'distance_duration';

export interface Exercise {
  id: string;
  name: string;
  category: ExerciseCategory;
  muscles: MuscleGroup[];
  equipment: Equipment;
  tracking: TrackingType;
  custom?: boolean;
  tip?: string;
}

export interface CustomExercise extends Exercise, BaseRecord {
  custom: true;
}

export interface ExerciseSet {
  id: string;
  weightKg?: number;
  reps?: number;
  durationSec?: number;
  distanceKm?: number;
  rpe?: number;
  completed: boolean;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  notes?: string;
  sets: ExerciseSet[];
}

export interface Workout extends BaseRecord {
  name: string;
  status: 'active' | 'completed';
  startedAt: number;
  endedAt?: number;
  date: DateKey;
  exercises: WorkoutExercise[];
  notes?: string;
  templateId?: string;
  rpe?: number;
  activityId?: string; // calendar entry created on completion
}

export interface TemplateExercise {
  exerciseId: string;
  sets: number;
  reps?: number;
  weightKg?: number;
  durationSec?: number;
  distanceKm?: number;
}

export interface WorkoutTemplate extends BaseRecord {
  name: string;
  notes?: string;
  exercises: TemplateExercise[];
  lastUsedAt?: number;
}

// ---------------------------------------------------------------- wellness
export interface WellnessEntry extends BaseRecord {
  date: DateKey; // one entry per day
  sleepHours?: number;
  sleepQuality?: number; // 1-5
  hydrationGlasses?: number;
  energy?: number; // 1-5
  mood?: number; // 1-5
  soreness?: number; // 1-5 (how sore you feel; information only)
  restingHr?: number; // manually supplied
  isRestDay?: boolean;
  notes?: string;
}

// ---------------------------------------------------------------- challenges
export type ChallengePeriod = 'daily' | 'weekly' | 'monthly' | 'custom';
export type ChallengeMetric =
  | 'activities_completed'
  | 'active_minutes'
  | 'active_days'
  | 'stretch_sessions'
  | 'workouts_completed'
  | 'checkins'
  | 'sleep_logged'
  | 'hydration_logged'
  | 'rest_days'
  | 'outdoor_sessions'
  | 'sports_sessions'
  | 'distinct_categories';

export interface Challenge extends BaseRecord {
  templateId?: string;
  periodKey?: string; // e.g. D2026-12-06, W2026-11-30, M2026-12
  title: string;
  description: string;
  icon: string;
  period: ChallengePeriod;
  metric: ChallengeMetric;
  target: number;
  startDate: DateKey;
  endDate: DateKey;
  status: 'active' | 'completed' | 'ended' | 'left';
  completedAt?: number;
  rewardXp: number;
  rewardCoins: number;
  reminder?: boolean;
}

export interface ChallengeTemplate {
  id: string;
  period: Exclude<ChallengePeriod, 'custom'>;
  title: string;
  description: string;
  icon: string;
  metric: ChallengeMetric;
  target: number;
  minTarget?: number;
  maxTarget?: number;
}

// ---------------------------------------------------------------- gamification
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface AchievementUnlock {
  id: string; // achievement id
  unlockedAt: number;
  schemaVersion: number;
}

/** A row in the append-only reward ledger. `id` is a deterministic idempotency key. */
export type LedgerKind =
  | 'activity'
  | 'checkin'
  | 'recovery'
  | 'new_activity'
  | 'milestone'
  | 'challenge'
  | 'achievement'
  | 'season'
  | 'welcome';

export interface LedgerEntry {
  id: string;
  kind: LedgerKind;
  label: string;
  xp: number;
  coins: number;
  requestedXp: number;
  dateKey: DateKey; // local day the reward was earned
  createdAt: number;
  refId?: string;
  capped?: boolean;
  schemaVersion: number;
}

export interface Purchase {
  id: string;
  itemId: string; // shop item id or `reward:<id>` for personal rewards
  label: string;
  price: number;
  createdAt: number;
  schemaVersion: number;
}

export type ShopSlot = 'head' | 'eyes' | 'ears' | 'body' | 'feet' | 'background' | 'celebration' | 'dashTheme' | 'frame' | 'title';

export interface ShopItem {
  id: string;
  slot: ShopSlot;
  name: string;
  description: string;
  price: number;
  rarity: Rarity;
  requiresLevel?: number;
  seasonal?: string; // month range label, e.g. "Dec"
  free?: boolean; // owned from the start
}

export interface InventoryItem {
  id: string; // shop item id
  acquiredAt: number;
  source: 'purchase' | 'starter' | 'reward';
  schemaVersion: number;
}

export type MascotSlot = Exclude<ShopSlot, 'dashTheme' | 'frame' | 'title'>;

export interface Mascot extends BaseRecord {
  id: 'mascot';
  name: string;
  color: string; // body colour id
  equipped: Partial<Record<MascotSlot, string>>;
}

export interface Reward extends BaseRecord {
  title: string;
  description?: string;
  cost: number;
  emoji: string;
  status: 'available' | 'redeemed';
  redeemedAt?: number;
}

export interface Milestone extends BaseRecord {
  title: string;
  target: number;
  unit: string;
  current: number;
  completedAt?: number;
}

// ---------------------------------------------------------------- notifications
export type NotificationCategory =
  | 'activity'
  | 'workout'
  | 'challenge'
  | 'achievement'
  | 'level'
  | 'reward'
  | 'report'
  | 'recovery';

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
  link?: string;
  schemaVersion: number;
}

// ---------------------------------------------------------------- settings
export type ThemeMode = 'system' | 'light' | 'dark';
export type WidgetId =
  | 'hero'
  | 'quick'
  | 'week'
  | 'upcoming'
  | 'recent'
  | 'challenges'
  | 'mascot'
  | 'achievements'
  | 'checkin'
  | 'recovery'
  | 'calendar'
  | 'milestones'
  | 'distribution';

export interface UserSettings extends BaseRecord {
  id: 'settings';
  theme: ThemeMode;
  units: Units;
  locale: string; // 'system' or BCP-47 tag used for date/number formats
  language?: 'system' | 'en' | 'ja' | 'th'; // interface language (added in 1.1; optional for older data)
  weekStartsOn: 0 | 1;
  dashTheme: string; // shop item id
  notifications: {
    enabled: boolean;
    browser: boolean;
    categories: Record<NotificationCategory, boolean>;
    quietHours: { enabled: boolean; start: string; end: string };
    reminderLeadMin: number;
    dailyReminder: { enabled: boolean; time: string };
  };
  accessibility: {
    motion: 'system' | 'reduced' | 'full';
    fontScale: 'sm' | 'md' | 'lg';
    highContrast: boolean;
  };
  dashboard: { order: WidgetId[]; hidden: WidgetId[] };
  lastExportAt?: number;
  lastWeeklyReport?: string; // week key already announced
}

// ---------------------------------------------------------------- future (2.0)
/** Planned for FoundyFit 2.0 (cloud). Types only: nothing in 1.0 stores these. */
export interface FamilyGroup extends BaseRecord {
  name: string;
  inviteCode: string;
  adminIds: string[];
  memberIds: string[];
  /** Wellness data stays private by default; members opt in per category. */
  sharing: { activities: boolean; achievements: boolean; challenges: boolean };
}

export interface Season {
  id: string; // YYYY-MM
  name: string;
  startDate: DateKey;
  endDate: DateKey;
  tiers: { id: string; name: string; xp: number; coins: number }[];
}
