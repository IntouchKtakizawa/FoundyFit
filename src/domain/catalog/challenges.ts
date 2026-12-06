import type { ChallengeMetric, ChallengeTemplate } from '../types';

// Gentle, optional challenges. No weight loss, food restriction or
// maximal-effort targets: everything rewards showing up, variety and rest.
export const CHALLENGE_TEMPLATES: ChallengeTemplate[] = [
  // Daily
  { id: 'd-planned', period: 'daily', title: 'Show up today', description: 'Complete one planned activity.', icon: 'CheckCircle2', metric: 'activities_completed', target: 1, minTarget: 1, maxTarget: 3 },
  { id: 'd-stretch', period: 'daily', title: 'Take time to stretch', description: 'Fit in a stretching or mobility session.', icon: 'PersonStanding', metric: 'stretch_sessions', target: 1, minTarget: 1, maxTarget: 2 },
  { id: 'd-checkin', period: 'daily', title: 'How are you, really?', description: 'Complete a wellness check-in.', icon: 'HeartHandshake', metric: 'checkins', target: 1, minTarget: 1, maxTarget: 1 },
  { id: 'd-move20', period: 'daily', title: 'Twenty-minute wiggle', description: 'Move for 20 minutes in any way you enjoy.', icon: 'Timer', metric: 'active_minutes', target: 20, minTarget: 10, maxTarget: 45 },
  { id: 'd-hydrate', period: 'daily', title: 'Hydration check', description: 'Log how much water you had today.', icon: 'GlassWater', metric: 'hydration_logged', target: 1, minTarget: 1, maxTarget: 1 },
  { id: 'd-outdoor', period: 'daily', title: 'Fresh air break', description: 'Do one outdoor activity you enjoy.', icon: 'Trees', metric: 'outdoor_sessions', target: 1, minTarget: 1, maxTarget: 1 },
  // Weekly
  { id: 'w-planned3', period: 'weekly', title: 'Three for the week', description: 'Complete three planned activities this week.', icon: 'CalendarCheck', metric: 'activities_completed', target: 3, minTarget: 1, maxTarget: 6 },
  { id: 'w-stretch2', period: 'weekly', title: 'Bend, don’t break', description: 'Stretch or do mobility work twice this week.', icon: 'PersonStanding', metric: 'stretch_sessions', target: 2, minTarget: 1, maxTarget: 5 },
  { id: 'w-rest', period: 'weekly', title: 'Schedule recovery time', description: 'Record a rest day this week. Recovery counts.', icon: 'BedDouble', metric: 'rest_days', target: 1, minTarget: 1, maxTarget: 3 },
  { id: 'w-sleep', period: 'weekly', title: 'Steady sleep routine', description: 'Log your sleep on five nights this week.', icon: 'Moon', metric: 'sleep_logged', target: 5, minTarget: 3, maxTarget: 7 },
  { id: 'w-outdoor', period: 'weekly', title: 'Outdoor adventure', description: 'Do an outdoor activity you enjoy.', icon: 'Trees', metric: 'outdoor_sessions', target: 1, minTarget: 1, maxTarget: 4 },
  { id: 'w-sport', period: 'weekly', title: 'Game on', description: 'Play a sport or join a PE class this week.', icon: 'Trophy', metric: 'sports_sessions', target: 1, minTarget: 1, maxTarget: 3 },
  { id: 'w-checkin', period: 'weekly', title: 'Check in with yourself', description: 'Complete four wellness check-ins this week.', icon: 'HeartHandshake', metric: 'checkins', target: 4, minTarget: 2, maxTarget: 7 },
  { id: 'w-workout', period: 'weekly', title: 'Planned workout', description: 'Finish a logged workout session.', icon: 'Dumbbell', metric: 'workouts_completed', target: 1, minTarget: 1, maxTarget: 4 },
  { id: 'w-variety', period: 'weekly', title: 'Mix it up', description: 'Do two different kinds of activity this week.', icon: 'Shuffle', metric: 'distinct_categories', target: 2, minTarget: 2, maxTarget: 4 },
  // Monthly
  { id: 'm-days12', period: 'monthly', title: 'A dozen active days', description: 'Be active on twelve days this month.', icon: 'CalendarDays', metric: 'active_days', target: 12, minTarget: 4, maxTarget: 20 },
  { id: 'm-variety4', period: 'monthly', title: 'Try a new sport', description: 'Do four different kinds of activity this month.', icon: 'Compass', metric: 'distinct_categories', target: 4, minTarget: 2, maxTarget: 6 },
  { id: 'm-workouts', period: 'monthly', title: 'Training rhythm', description: 'Finish six logged workouts this month.', icon: 'Dumbbell', metric: 'workouts_completed', target: 6, minTarget: 2, maxTarget: 12 },
  { id: 'm-rest4', period: 'monthly', title: 'Recovery rhythm', description: 'Record four rest days this month.', icon: 'BedDouble', metric: 'rest_days', target: 4, minTarget: 2, maxTarget: 8 },
  { id: 'm-checkin15', period: 'monthly', title: 'Mindful month', description: 'Check in on fifteen days this month.', icon: 'Sparkles', metric: 'checkins', target: 15, minTarget: 5, maxTarget: 25 },
];

export const METRIC_LABELS: Record<ChallengeMetric, { label: string; unit: string }> = {
  activities_completed: { label: 'Activities completed', unit: 'activities' },
  active_minutes: { label: 'Active minutes', unit: 'min' },
  active_days: { label: 'Active days', unit: 'days' },
  stretch_sessions: { label: 'Stretching or mobility sessions', unit: 'sessions' },
  workouts_completed: { label: 'Logged workouts finished', unit: 'workouts' },
  checkins: { label: 'Wellness check-ins', unit: 'check-ins' },
  sleep_logged: { label: 'Nights of sleep logged', unit: 'nights' },
  hydration_logged: { label: 'Days with hydration logged', unit: 'days' },
  rest_days: { label: 'Rest days recorded', unit: 'days' },
  outdoor_sessions: { label: 'Outdoor activities', unit: 'sessions' },
  sports_sessions: { label: 'Sports or PE sessions', unit: 'sessions' },
  distinct_categories: { label: 'Different activity types', unit: 'types' },
};

export const OFFERS_PER_PERIOD = { daily: 3, weekly: 3, monthly: 2 } as const;
