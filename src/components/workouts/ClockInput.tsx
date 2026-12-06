import { useEffect, useState } from 'react';
import { formatClock } from '@/lib/date';
import { parseClock } from './utils';

/** mm:ss (or plain seconds) input for timed sets. */
export function ClockInput({ value, onChange, label, className }: { value?: number; onChange: (sec: number | undefined) => void; label: string; className?: string }) {
  const [text, setText] = useState(value ? formatClock(value) : '');
  useEffect(() => { setText(value ? formatClock(value) : ''); }, [value]);
  return (
    <input
      className={className ?? 'input px-2 py-1.5 text-center num'}
      inputMode="numeric"
      placeholder="0:00"
      aria-label={label}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const s = parseClock(text);
        onChange(s === undefined ? undefined : Math.min(24 * 3600, Math.max(0, Math.round(s))));
        setText(s ? formatClock(s) : '');
      }}
    />
  );
}
