// Repository interfaces. The UI and services depend only on these contracts.
// FoundyFit 1.0 ships local IndexedDB implementations (./local.ts); a future
// Firebase release adds Firestore implementations of the same interfaces and
// swaps them in through src/data/index.ts.
import type {
  AchievementUnlock, Activity, AppNotification, Challenge, CustomExercise, FamilyGroup, InventoryItem, LedgerEntry,
  LedgerKind, Mascot, Milestone, Purchase, Reward, UserProfile, UserSettings, WellnessEntry, Workout, WorkoutTemplate,
} from '@/domain/types';
import type { DateKey } from '@/lib/date';

export interface CrudRepository<T extends { id: string }> {
  get(id: string): Promise<T | undefined>;
  list(): Promise<T[]>;
  put(item: T): Promise<T>;
  delete(id: string): Promise<void>;
}

export interface ProfileRepository {
  get(): Promise<UserProfile | undefined>;
  save(profile: UserProfile): Promise<UserProfile>;
}

export interface SettingsRepository {
  get(): Promise<UserSettings>;
  save(settings: UserSettings): Promise<UserSettings>;
}

export interface ActivityRepository extends CrudRepository<Activity> {
  byWorkout(workoutId: string): Promise<Activity | undefined>;
}

export interface WorkoutRepository extends CrudRepository<Workout> {
  active(): Promise<Workout | undefined>;
}

export type TemplateRepository = CrudRepository<WorkoutTemplate>;
export type ExerciseRepository = CrudRepository<CustomExercise>;

export interface WellnessRepository extends CrudRepository<WellnessEntry> {
  byDate(date: DateKey): Promise<WellnessEntry | undefined>;
}

export interface ChallengeRepository extends CrudRepository<Challenge> {
  byPeriod(templateId: string, periodKey: string): Promise<Challenge | undefined>;
}

export interface AchievementRepository {
  list(): Promise<AchievementUnlock[]>;
  /** Records an unlock once. Returns false if it was already unlocked. */
  unlock(id: string, at: number): Promise<boolean>;
}

export interface AwardRequest {
  key: string; // deterministic idempotency key
  kind: LedgerKind;
  label: string;
  xp: number;
  coins: number;
  refId?: string;
}

export type PurchaseResult =
  | { ok: true; purchase: Purchase; balance: number }
  | { ok: false; reason: 'insufficient' | 'owned' | 'invalid'; balance: number };

export interface RewardsRepository {
  ledger(): Promise<LedgerEntry[]>;
  /** Idempotent, daily-capped award. Returns null if the key was already rewarded. */
  award(req: AwardRequest, today: DateKey): Promise<LedgerEntry | null>;
  purchases(): Promise<Purchase[]>;
  inventory(): Promise<InventoryItem[]>;
  grant(itemId: string, source: InventoryItem['source']): Promise<void>;
  balance(): Promise<number>;
  /** Atomically checks balance/ownership and records the purchase. */
  buy(itemId: string, label: string, price: number, opts: { addToInventory: boolean }): Promise<PurchaseResult>;
}

export type PersonalRewardRepository = CrudRepository<Reward>;
export type MilestoneRepository = CrudRepository<Milestone>;

export interface MascotRepository {
  get(): Promise<Mascot>;
  save(m: Mascot): Promise<Mascot>;
}

export interface NotificationRepository {
  list(): Promise<AppNotification[]>;
  add(n: AppNotification): Promise<boolean>; // false if the id already exists
  markRead(id: string): Promise<void>;
  markAllRead(): Promise<void>;
  clear(): Promise<void>;
}

/** FoundyFit 2.0. Defined so the multiplayer layer has a stable contract; not implemented locally. */
export interface FamilyGroupRepository {
  mine(): Promise<FamilyGroup[]>;
  create(name: string): Promise<FamilyGroup>;
  join(inviteCode: string): Promise<FamilyGroup>;
  leave(groupId: string): Promise<void>;
}

export interface Repositories {
  profile: ProfileRepository;
  settings: SettingsRepository;
  activities: ActivityRepository;
  workouts: WorkoutRepository;
  templates: TemplateRepository;
  exercises: ExerciseRepository;
  wellness: WellnessRepository;
  challenges: ChallengeRepository;
  achievements: AchievementRepository;
  rewards: RewardsRepository;
  personalRewards: PersonalRewardRepository;
  milestones: MilestoneRepository;
  mascot: MascotRepository;
  notifications: NotificationRepository;
}

export interface DataSource {
  kind: 'local' | 'cloud';
  repos: Repositories;
  /** Runs `query` now and again whenever data it read changes. Returns an unsubscribe function. */
  observe<T>(query: (repos: Repositories) => Promise<T>, onValue: (v: T) => void, onError?: (e: unknown) => void): () => void;
}
