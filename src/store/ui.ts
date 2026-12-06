import { create } from 'zustand';

// Zustand holds UI/session state only. Domain data lives in IndexedDB and is
// read through repositories, so there is one source of truth.
export interface Toast {
  id: number;
  title: string;
  body?: string;
  tone?: 'default' | 'success' | 'xp' | 'warn' | 'danger';
  icon?: string;
}

export interface Celebration {
  id: number;
  kind: 'achievement' | 'level' | 'challenge' | 'milestone' | 'purchase' | 'workout' | 'season';
  title: string;
  subtitle?: string;
  icon?: string;
  xp?: number;
  coins?: number;
  rarity?: string;
}

export interface QuickLogPreset {
  date?: string;
  category?: string;
  activityId?: string;
}

interface UiState {
  toasts: Toast[];
  celebrations: Celebration[];
  quickLog: QuickLogPreset | null;
  notificationsOpen: boolean;
  mascotMood: { mood: 'celebrate' | 'exercise' | null; until: number };
  toast(t: Omit<Toast, 'id'>): void;
  dismissToast(id: number): void;
  celebrate(c: Omit<Celebration, 'id'>): void;
  dismissCelebration(id: number): void;
  openQuickLog(p?: QuickLogPreset): void;
  closeQuickLog(): void;
  setNotificationsOpen(v: boolean): void;
  cheer(mood: 'celebrate' | 'exercise', ms?: number): void;
}

let seq = 1;

export const useUi = create<UiState>((set, get) => ({
  toasts: [],
  celebrations: [],
  quickLog: null,
  notificationsOpen: false,
  mascotMood: { mood: null, until: 0 },
  toast: (t) => {
    const id = seq++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }));
    setTimeout(() => get().dismissToast(id), 4200);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  celebrate: (c) => {
    set((s) => ({ celebrations: [...s.celebrations, { ...c, id: seq++ }] }));
    get().cheer('celebrate', 6000);
  },
  dismissCelebration: (id) => set((s) => ({ celebrations: s.celebrations.filter((c) => c.id !== id) })),
  openQuickLog: (p) => set({ quickLog: p ?? {} }),
  closeQuickLog: () => set({ quickLog: null }),
  setNotificationsOpen: (v) => set({ notificationsOpen: v }),
  cheer: (mood, ms = 4000) => set({ mascotMood: { mood, until: Date.now() + ms } }),
}));
