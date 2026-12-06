import type { Mascot as MascotRecord, MascotSlot, ShopItem } from '@/domain/types';
import { Mascot } from '@/components/mascot/Mascot';
import { Avatar } from '@/components/ui/Avatar';
import { cx } from '@/components/ui/primitives';
import { t } from '@/i18n';

export const MASCOT_SLOTS: MascotSlot[] = ['head', 'eyes', 'ears', 'body', 'feet', 'background', 'celebration'];
export const isMascotSlot = (slot: ShopItem['slot']): slot is MascotSlot => (MASCOT_SLOTS as string[]).includes(slot);

export const THEME_SWATCH: Record<string, string> = {
  'theme-classic': '#F97316',
  'theme-ocean': '#0EA5E9',
  'theme-forest': '#16A34A',
  'theme-grape': '#8B5CF6',
  'theme-sunset': '#EC4899',
};

/** Visual preview of any shop item, layered on top of the user's current look. */
export function ItemPreview({ item, mascot, avatar, size = 120, className }: { item: ShopItem; mascot?: Pick<MascotRecord, 'color' | 'equipped'>; avatar?: string; size?: number; className?: string }) {
  if (isMascotSlot(item.slot)) {
    const equipped = { ...(mascot?.equipped ?? {}), [item.slot]: item.id };
    return <Mascot mascot={{ color: mascot?.color ?? 'orange', equipped }} mood={item.slot === 'celebration' ? 'celebrate' : 'idle'} size={size} className={className} title={t('Preview of {name}', { name: t(item.name) })} />;
  }
  if (item.slot === 'dashTheme') {
    const c = THEME_SWATCH[item.id] ?? '#F97316';
    return (
      <div className={cx('grid place-items-center rounded-[28px] bg-sunken', className)} style={{ width: size, height: size }} aria-label={t('{name} colour preview', { name: t(item.name) })}>
        <div className="w-3/4 space-y-1.5 rounded-xl bg-surface p-2 shadow-card">
          <div className="h-2 w-1/2 rounded-full" style={{ background: c }} />
          <div className="h-6 rounded-lg" style={{ background: `${c}26` }}>
            <div className="h-full w-2/3 rounded-lg" style={{ background: c }} />
          </div>
          <div className="flex gap-1"><div className="h-2 flex-1 rounded-full bg-sunken" /><div className="h-2 w-4 rounded-full" style={{ background: c }} /></div>
        </div>
      </div>
    );
  }
  if (item.slot === 'frame') {
    return (
      <div className={cx('grid place-items-center rounded-[28px] bg-sunken', className)} style={{ width: size, height: size }}>
        <Avatar id={avatar} frame={item.id === 'frame-none' ? undefined : item.id} size={Math.round(size * 0.45)} />
      </div>
    );
  }
  return (
    <div className={cx('grid place-items-center rounded-[28px] bg-iris-soft p-3 text-center', className)} style={{ width: size, height: size }}>
      <span className="font-display text-sm font-extrabold leading-tight text-iris-ink">“{t(item.name)}”</span>
    </div>
  );
}
