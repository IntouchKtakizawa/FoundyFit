import type { ReactNode } from 'react';
import { cx } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { value: T; label: ReactNode; icon?: string; count?: number }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto rounded-2xl bg-sunken p-1 scrollbar-none" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.value} type="button" role="tab" aria-selected={value === tab.value} onClick={() => onChange(tab.value)}
          className={cx('inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition', value === tab.value ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg')}
        >
          {tab.icon && <Icon name={tab.icon} className="h-4 w-4" />}
          {tab.label}
          {tab.count !== undefined && <span className={cx('num rounded-full px-1.5 text-[11px]', value === tab.value ? 'bg-brand-soft text-brand-strong' : 'bg-border/60')}>{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function CoinAmount({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 font-semibold', className)}>
      <Icon name="Coins" className="h-4 w-4 text-[#EAB308]" />
      <span className="num">{value.toLocaleString()}</span>
    </span>
  );
}
