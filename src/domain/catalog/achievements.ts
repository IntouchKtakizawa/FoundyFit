import type { Rarity } from '../types';
import type { Stats } from '../stats';

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string; // lucide icon name
  rarity: Rarity;
  category: 'Getting started' | 'Variety' | 'Consistency' | 'Wellness' | 'Milestones' | 'Collection';
  xp: number;
  coins: number;
  progress: (s: Stats) => { current: number; target: number };
}

const p = (current: number, target: number) => ({ current: Math.min(current, target), target });

export const RARITY_META: Record<Rarity, { label: string; color: string; xp: number; coins: number }> = {
  common: { label: 'Common', color: '#64748B', xp: 25, coins: 10 },
  uncommon: { label: 'Uncommon', color: '#22C55E', xp: 50, coins: 20 },
  rare: { label: 'Rare', color: '#0EA5E9', xp: 100, coins: 40 },
  epic: { label: 'Epic', color: '#6366F1', xp: 200, coins: 80 },
  legendary: { label: 'Legendary', color: '#F97316', xp: 400, coins: 150 },
};

const def = (
  id: string, name: string, description: string, icon: string, rarity: Rarity,
  category: AchievementDef['category'], progress: AchievementDef['progress'],
): AchievementDef => ({ id, name, description, icon, rarity, category, xp: RARITY_META[rarity].xp, coins: RARITY_META[rarity].coins, progress });

// 45 original achievements. Every unlock condition rewards participation,
// variety, recovery or consistency, never volume extremes or body metrics.
export const ACHIEVEMENTS: AchievementDef[] = [
  // Getting started
  def('first-steps', 'First Steps', 'Record your first activity.', 'Footprints', 'common', 'Getting started', (s) => p(s.totalCompleted, 1)),
  def('hello-me', 'Hello, Me', 'Complete your first wellness check-in.', 'HeartHandshake', 'common', 'Getting started', (s) => p(s.checkins, 1)),
  def('routine-builder', 'Routine Builder', 'Create your first workout template.', 'ClipboardList', 'common', 'Getting started', (s) => p(s.templates, 1)),
  def('plan-ahead', 'Plan Ahead', 'Schedule an activity for a future day.', 'CalendarPlus', 'common', 'Getting started', (s) => p(s.plannedAhead, 1)),
  def('iron-initiate', 'Iron Initiate', 'Finish your first logged workout session.', 'Dumbbell', 'common', 'Getting started', (s) => p(s.workoutsCompleted, 1)),
  def('looking-sharp', 'Looking Sharp', 'Dress up your mascot with an item from the shop.', 'Shirt', 'common', 'Getting started', (s) => p(s.itemsEquipped, 1)),
  def('challenger', 'Challenger', 'Complete your first challenge.', 'Flag', 'common', 'Getting started', (s) => p(s.challengesCompleted, 1)),
  def('data-guardian', 'Data Guardian', 'Export a backup of your data.', 'ShieldCheck', 'common', 'Getting started', (s) => p(s.exported ? 1 : 0, 1)),
  def('on-repeat', 'On Repeat', 'Create a recurring plan on the calendar.', 'Repeat', 'common', 'Getting started', (s) => p(s.recurringPlans, 1)),

  // Variety
  def('aqua-adventurer', 'Aqua Adventurer', 'Record a swimming session.', 'Waves', 'uncommon', 'Variety', (s) => p(s.byCategory.swimming, 1)),
  def('pedal-pusher', 'Pedal Pusher', 'Record a cycling session.', 'Bike', 'uncommon', 'Variety', (s) => p(s.byCategory.cycling, 1)),
  def('trailblazer', 'Trailblazer', 'Record a run.', 'Zap', 'uncommon', 'Variety', (s) => p(s.byCategory.running, 1)),
  def('wanderer', 'Wanderer', 'Record five walks.', 'Footprints', 'uncommon', 'Variety', (s) => p(s.byCategory.walking, 5)),
  def('team-player', 'Team Player', 'Record a sports session.', 'Trophy', 'uncommon', 'Variety', (s) => p(s.byCategory.sports, 1)),
  def('class-act', 'Class Act', 'Record a physical education class.', 'School', 'uncommon', 'Variety', (s) => p(s.byCategory.pe, 1)),
  def('bendy-buddy', 'Bendy Buddy', 'Complete five stretching sessions.', 'PersonStanding', 'uncommon', 'Variety', (s) => p(s.byCategory.stretching, 5)),
  def('joint-venture', 'Joint Venture', 'Complete five mobility sessions.', 'Orbit', 'uncommon', 'Variety', (s) => p(s.byCategory.mobility, 5)),
  def('explorer', 'Explorer', 'Try five different activities.', 'Compass', 'rare', 'Variety', (s) => p(s.distinctCategories, 5)),
  def('gym-explorer', 'Gym Explorer', 'Try ten different gym exercises.', 'Search', 'rare', 'Variety', (s) => p(s.distinctGymExercises, 10)),
  def('inventor', 'Inventor', 'Create a custom exercise.', 'Lightbulb', 'uncommon', 'Variety', (s) => p(s.customExercises, 1)),
  def('early-bird', 'Early Bird', 'Complete an activity that starts before 8:00.', 'Sunrise', 'uncommon', 'Variety', (s) => p(s.earlyBird, 1)),
  def('moonlight-mover', 'Moonlight Mover', 'Complete an activity that starts after 20:00.', 'MoonStar', 'uncommon', 'Variety', (s) => p(s.nightOwl, 1)),
  def('weekend-warrior', 'Weekend Warrior', 'Be active on four different weekend days.', 'PartyPopper', 'rare', 'Variety', (s) => p(s.weekendDays, 4)),
  def('all-rounder', 'All-Rounder', 'Try every activity type in FoundyFit.', 'Globe', 'epic', 'Variety', (s) => p(s.distinctCategories, 9)),

  // Consistency
  def('rhythm-found', 'Rhythm Found', 'Be active in three weeks in a row.', 'Music', 'rare', 'Consistency', (s) => p(s.weekStreak.longest, 3)),
  def('unstoppable-rhythm', 'Unstoppable Rhythm', 'Be active in eight weeks in a row.', 'Infinity', 'epic', 'Consistency', (s) => p(s.weekStreak.longest, 8)),
  def('double-digits', 'Double Digits', 'Complete ten activities.', 'Hash', 'uncommon', 'Consistency', (s) => p(s.totalCompleted, 10)),
  def('half-century', 'Half Century', 'Complete fifty activities.', 'Medal', 'rare', 'Consistency', (s) => p(s.totalCompleted, 50)),
  def('centurion', 'Centurion', 'Complete one hundred activities.', 'Award', 'epic', 'Consistency', (s) => p(s.totalCompleted, 100)),
  def('ten-hour-club', 'Ten-Hour Club', 'Spend ten hours being active in total.', 'Timer', 'rare', 'Consistency', (s) => p(Math.floor(s.activeMinutes / 60), 10)),
  def('long-haul', 'Long Haul', 'Cover 50 km of distance in total.', 'Route', 'rare', 'Consistency', (s) => p(Math.floor(s.distanceKm), 50)),
  def('set-collector', 'Set Collector', 'Complete 100 sets across your workouts.', 'Layers', 'rare', 'Consistency', (s) => p(s.setsCompleted, 100)),
  def('year-of-motion', 'Year of Motion', 'Be active in 26 different weeks.', 'CalendarRange', 'legendary', 'Consistency', (s) => p(s.activeWeeks.size, 26)),
  def('foundy-veteran', 'Foundy Veteran', 'Stay active with FoundyFit across six different months.', 'Crown', 'legendary', 'Consistency', (s) => p(s.activeMonths.size, 6)),

  // Wellness
  def('recovery-master', 'Recovery Master', 'Record five recovery days.', 'BedDouble', 'rare', 'Wellness', (s) => p(s.restDays.size, 5)),
  def('night-owl-no-more', 'Night Owl No More', 'Log your sleep seven nights in a row.', 'Moon', 'rare', 'Wellness', (s) => p(s.sleepStreak.longest, 7)),
  def('self-aware', 'Self-Aware', 'Check in seven days in a row.', 'Sparkles', 'rare', 'Wellness', (s) => p(s.checkinStreak.longest, 7)),
  def('hydration-station', 'Hydration Station', 'Log your hydration on ten days.', 'GlassWater', 'uncommon', 'Wellness', (s) => p(s.hydrationDays, 10)),
  def('balanced-week', 'Balanced Week', 'In one week, do strength, cardio-style and recovery or stretching.', 'Scale', 'rare', 'Wellness', (s) => p(s.balancedWeeks, 1)),
  def('dear-diary', 'Dear Diary', 'Write notes on five activities or check-ins.', 'NotebookPen', 'common', 'Wellness', (s) => p(s.notesWritten, 5)),

  // Milestones & progression
  def('milestone-maker', 'Milestone Maker', 'Complete a personal milestone.', 'Mountain', 'uncommon', 'Milestones', (s) => p(s.milestonesCompleted, 1)),
  def('challenge-accepted', 'Challenge Accepted', 'Complete five challenges.', 'Swords', 'rare', 'Milestones', (s) => p(s.challengesCompleted, 5)),
  def('challenge-champion', 'Challenge Champion', 'Complete twenty challenges.', 'Shield', 'epic', 'Milestones', (s) => p(s.challengesCompleted, 20)),
  def('double-digit-level', 'Double-Digit Level', 'Reach level 10.', 'TrendingUp', 'epic', 'Milestones', (s) => p(s.level, 10)),
  def('foundy-legend', 'Foundy Legend', 'Reach level 25.', 'Gem', 'legendary', 'Milestones', (s) => p(s.level, 25)),

  // Collection
  def('collector', 'Collector', 'Own ten shop items.', 'ShoppingBag', 'epic', 'Collection', (s) => p(s.itemsOwned, 10)),
];

export const ACHIEVEMENT_MAP = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a])) as Record<string, AchievementDef>;
