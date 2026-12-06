export interface NavItem { to: string; label: string; icon: string; mobile?: boolean }

export const NAV: NavItem[] = [
  { to: '/', label: 'Overview', icon: 'LayoutDashboard', mobile: true },
  { to: '/calendar', label: 'Calendar', icon: 'CalendarDays', mobile: true },
  { to: '/workouts', label: 'Workouts', icon: 'Dumbbell', mobile: true },
  { to: '/wellness', label: 'Wellness', icon: 'HeartPulse', mobile: true },
  { to: '/challenges', label: 'Challenges', icon: 'Flag' },
  { to: '/mascot', label: 'Mascot', icon: 'Smile' },
  { to: '/achievements', label: 'Achievements', icon: 'Award' },
  { to: '/rewards', label: 'Rewards', icon: 'Store' },
  { to: '/reports', label: 'Reports', icon: 'BarChart3' },
  { to: '/history', label: 'Activity History', icon: 'History' },
  { to: '/settings', label: 'Settings', icon: 'Settings' },
];
