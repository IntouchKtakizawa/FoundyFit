import { avatarById } from '@/domain/catalog/activities';
import { cx } from './primitives';

const FRAMES: Record<string, string> = {
  'frame-orange': 'ring-[3px] ring-[#F97316] ring-offset-2 ring-offset-surface',
  'frame-rainbow': 'p-[3px] bg-[conic-gradient(#F97316,#EAB308,#22C55E,#0EA5E9,#6366F1,#EC4899,#F97316)]',
  'frame-gold': 'ring-[3px] ring-[#EAB308] ring-offset-2 ring-offset-surface shadow-[0_0_12px_rgba(234,179,8,0.6)]',
};

export function Avatar({ id, frame, size = 40, className }: { id?: string; frame?: string; size?: number; className?: string }) {
  const a = avatarById(id);
  const rainbow = frame === 'frame-rainbow';
  const inner = (
    <span className="grid place-items-center rounded-full" style={{ width: size, height: size, background: a.bg, fontSize: size * 0.55 }} aria-hidden>
      {a.emoji}
    </span>
  );
  return <span className={cx('inline-grid shrink-0 place-items-center rounded-full', frame && FRAMES[frame], className)}>{rainbow ? <span className="rounded-full bg-surface p-[2px]">{inner}</span> : inner}</span>;
}
