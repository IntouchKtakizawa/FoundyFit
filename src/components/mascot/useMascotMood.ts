import { useEffect, useState } from 'react';
import { useUi } from '@/store/ui';
import { useData, useNow } from '@/hooks/useData';
import { todayKey } from '@/lib/date';
import type { MascotMood } from './Mascot';

/**
 * Foundy reacts to what you're doing: exercising during a workout, celebrating
 * after wins, napping late at night or on rest days, and otherwise idling with
 * the occasional wave or silly face. Never sad.
 */
export function useMascotMood(): MascotMood {
  const now = useNow();
  const cheer = useUi((s) => s.mascotMood);
  const active = useData((r) => r.workouts.active());
  const today = todayKey(new Date(now));
  const rest = useData((r) => r.wellness.byDate(today), [today]);
  const [variant, setVariant] = useState<MascotMood>('idle');
  useEffect(() => {
    const id = setInterval(() => {
      const roll = Math.random();
      setVariant(roll < 0.18 ? 'wave' : roll < 0.3 ? 'silly' : 'idle');
    }, 7000);
    return () => clearInterval(id);
  }, []);
  if (cheer.mood && cheer.until > now) return cheer.mood;
  if (active) return 'exercise';
  const h = new Date(now).getHours();
  if (h >= 23 || h < 6 || rest?.isRestDay) return 'sleep';
  return variant;
}
