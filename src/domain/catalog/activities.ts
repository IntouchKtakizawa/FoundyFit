import type { ActivityCategory, GoalId } from '../types';

export interface CategoryMeta {
  id: ActivityCategory;
  label: string;
  icon: string; // lucide icon name, resolved in components/ui/Icon
  color: string; // hex used for calendar dots and charts
  defaultMinutes: number;
  hasDistance: boolean;
  outdoor: boolean;
  group: 'strength' | 'cardio' | 'flex' | 'play' | 'recovery' | 'other';
}

// Category colours are spaced around the wheel so neighbouring entries stay
// distinguishable on the calendar in both themes.
export const CATEGORIES: CategoryMeta[] = [
  { id: 'gym', label: 'Gym workout', icon: 'Dumbbell', color: '#F97316', defaultMinutes: 45, hasDistance: false, outdoor: false, group: 'strength' },
  { id: 'walking', label: 'Walking', icon: 'Footprints', color: '#22C55E', defaultMinutes: 30, hasDistance: true, outdoor: true, group: 'cardio' },
  { id: 'running', label: 'Running', icon: 'Zap', color: '#EF4444', defaultMinutes: 30, hasDistance: true, outdoor: true, group: 'cardio' },
  { id: 'swimming', label: 'Swimming', icon: 'Waves', color: '#0EA5E9', defaultMinutes: 40, hasDistance: true, outdoor: true, group: 'cardio' },
  { id: 'cycling', label: 'Cycling', icon: 'Bike', color: '#14B8A6', defaultMinutes: 45, hasDistance: true, outdoor: true, group: 'cardio' },
  { id: 'sports', label: 'Sports', icon: 'Trophy', color: '#EAB308', defaultMinutes: 60, hasDistance: false, outdoor: true, group: 'play' },
  { id: 'stretching', label: 'Stretching', icon: 'PersonStanding', color: '#A855F7', defaultMinutes: 15, hasDistance: false, outdoor: false, group: 'flex' },
  { id: 'mobility', label: 'Mobility', icon: 'Orbit', color: '#6366F1', defaultMinutes: 20, hasDistance: false, outdoor: false, group: 'flex' },
  { id: 'pe', label: 'Physical education', icon: 'School', color: '#EC4899', defaultMinutes: 50, hasDistance: false, outdoor: false, group: 'play' },
  { id: 'rest', label: 'Rest day', icon: 'BedDouble', color: '#64748B', defaultMinutes: 0, hasDistance: false, outdoor: false, group: 'recovery' },
  { id: 'other', label: 'Other', icon: 'Sparkles', color: '#8B5CF6', defaultMinutes: 30, hasDistance: false, outdoor: false, group: 'other' },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<ActivityCategory, CategoryMeta>;

export const categoryMeta = (id: ActivityCategory): CategoryMeta => CATEGORY_MAP[id] ?? CATEGORY_MAP.other;

/** Categories that count toward "try something new" and the All-Rounder achievement. */
export const ACTIVE_CATEGORIES: ActivityCategory[] = ['gym', 'walking', 'running', 'swimming', 'cycling', 'sports', 'stretching', 'mobility', 'pe'];

export const GOALS: { id: GoalId; label: string; blurb: string; icon: string }[] = [
  { id: 'consistency', label: 'Build a steady habit', blurb: 'Show up regularly, at your own pace.', icon: 'CalendarCheck' },
  { id: 'strength', label: 'Get stronger', blurb: 'Track lifts and bodyweight work.', icon: 'Dumbbell' },
  { id: 'flexibility', label: 'Move more freely', blurb: 'Stretching and mobility routines.', icon: 'PersonStanding' },
  { id: 'sports', label: 'Play more sport', blurb: 'Games, matches and team practice.', icon: 'Trophy' },
  { id: 'sleep', label: 'Better sleep habits', blurb: 'Notice your sleep routine.', icon: 'Moon' },
  { id: 'balance', label: 'Balance activity and recovery', blurb: 'Plan rest as seriously as effort.', icon: 'Scale' },
  { id: 'wellbeing', label: 'Feel good overall', blurb: 'Energy, mood and everyday movement.', icon: 'Smile' },
];

export const AVATARS: { id: string; emoji: string; bg: string }[] = [
  { id: 'fox', emoji: '🦊', bg: '#FFEDD5' },
  { id: 'panda', emoji: '🐼', bg: '#E5E7EB' },
  { id: 'tiger', emoji: '🐯', bg: '#FEF3C7' },
  { id: 'frog', emoji: '🐸', bg: '#DCFCE7' },
  { id: 'octopus', emoji: '🐙', bg: '#FCE7F3' },
  { id: 'koala', emoji: '🐨', bg: '#E0E7FF' },
  { id: 'unicorn', emoji: '🦄', bg: '#F3E8FF' },
  { id: 'penguin', emoji: '🐧', bg: '#E0F2FE' },
  { id: 'otter', emoji: '🦦', bg: '#FFE4E6' },
  { id: 'lion', emoji: '🦁', bg: '#FEF9C3' },
  { id: 'robot', emoji: '🤖', bg: '#E2E8F0' },
  { id: 'cactus', emoji: '🌵', bg: '#D1FAE5' },
];

export const avatarById = (id?: string) => AVATARS.find((a) => a.id === id) ?? AVATARS[0];

export const CALENDAR_COLORS = ['#F97316', '#22C55E', '#6366F1', '#EF4444', '#0EA5E9', '#EAB308', '#EC4899', '#14B8A6', '#A855F7', '#64748B'];
