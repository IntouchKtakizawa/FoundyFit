import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { MascotSlot } from '@/domain/types';
import { MASCOT_COLORS, SHOP_ITEMS, SLOT_LABELS } from '@/domain/catalog/shop';
import { Mascot, type MascotMood } from '@/components/mascot/Mascot';
import { useMascotMood } from '@/components/mascot/useMascotMood';
import { useInventory, useMascot } from '@/hooks/useData';
import { Button, Card, CardHeader, PageHeader, PageSkeleton, cx } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { MASCOT_SLOTS } from '@/components/gamification/ItemPreview';
import { CoinAmount } from '@/components/gamification/Tabs';
import { equipMascot, saveMascot } from '@/services/actions';
import { useUi } from '@/store/ui';
import { t } from '@/i18n';

const MOODS: { value: MascotMood; label: string; icon: string }[] = [
  { value: 'idle', label: 'Idle', icon: 'Smile' },
  { value: 'wave', label: 'Wave', icon: 'HeartHandshake' },
  { value: 'silly', label: 'Silly', icon: 'Sparkles' },
  { value: 'celebrate', label: 'Celebrate', icon: 'PartyPopper' },
  { value: 'exercise', label: 'Exercise', icon: 'Dumbbell' },
  { value: 'sleep', label: 'Sleep', icon: 'Moon' },
];

const SLOT_ICON: Record<MascotSlot, string> = { head: 'Crown', eyes: 'Eye', ears: 'Music', body: 'Shirt', feet: 'Footprints', background: 'Mountain', celebration: 'PartyPopper' };
const REQUIRED: MascotSlot[] = ['background', 'celebration']; // always show something

export default function MascotPage() {
  const mascot = useMascot();
  const inventory = useInventory();
  const liveMood = useMascotMood();
  const [preview, setPreview] = useState<MascotMood | null>(null);
  const [slot, setSlot] = useState<MascotSlot>('head');
  const [name, setName] = useState('');
  useEffect(() => { if (mascot) setName(mascot.name); }, [mascot?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!mascot || !inventory) return <PageSkeleton />;
  const owned = new Set(inventory.map((i) => i.id));
  const mood = preview ?? liveMood;
  const slotItems = SHOP_ITEMS.filter((i) => i.slot === slot);

  return (
    <div className="space-y-5">
      <PageHeader eyebrow={t('Your buddy')} title={t('Meet {name}', { name: mascot.name })} subtitle={t("Dress up your mascot with items you've earned. It reacts to your activity, rest and wins.")} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="relative">
              <Mascot mascot={mascot} mood={mood} size="100%" className="block aspect-square w-full" title={`${mascot.name}, ${t(MOODS.find((m) => m.value === mood)?.label ?? 'Idle')}`} />
              <span className="absolute left-3 top-3 rounded-full bg-surface/90 px-3 py-1 text-xs font-semibold shadow-card">{preview ? t('Previewing: {mood}', { mood: t(MOODS.find((m) => m.value === preview)?.label ?? 'Idle') }) : t('Right now: {mood}', { mood: t(MOODS.find((m) => m.value === liveMood)?.label ?? 'Idle') })}</span>
            </div>
            <div className="p-4">
              <p className="label">{t('Preview a mood')}</p>
              <div className="grid grid-cols-3 gap-2">
                {MOODS.map((m) => (
                  <button key={m.value} type="button" aria-pressed={mood === m.value && !!preview} onClick={() => setPreview(preview === m.value ? null : m.value)}
                    className={cx('flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold transition', preview === m.value ? 'border-brand bg-brand-soft text-brand-strong' : 'border-border text-muted hover:text-fg')}>
                    <Icon name={m.icon} className="h-3.5 w-3.5" />{t(m.label)}
                  </button>
                ))}
              </div>
              {preview && <Button size="sm" variant="ghost" className="mt-2" icon="RotateCcw" onClick={() => setPreview(null)}>{t('Back to live mood')}</Button>}
            </div>
          </Card>
          <Card className="card-pad">
            <CardHeader title={t('Name & colour')} icon="Palette" />
            <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (!name.trim()) return; await saveMascot({ name: name.trim() }); useUi.getState().toast({ title: t('Say hi to {name}!', { name: name.trim() }), tone: 'success', icon: 'Smile' }); }}>
              <input className="input" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} aria-label={t('Mascot name')} />
              <Button type="submit" variant="secondary" disabled={!name.trim() || name.trim() === mascot.name}>{t('Rename')}</Button>
            </form>
            <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label={t('Mascot colour')}>
              {MASCOT_COLORS.map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={mascot.color === c.id} aria-label={t(c.name)} title={t(c.name)} onClick={() => saveMascot({ color: c.id })}
                  className={cx('h-10 w-10 rounded-full border-[3px] transition', mascot.color === c.id ? 'scale-110 border-fg' : 'border-transparent hover:scale-105')} style={{ background: c.body }} />
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="card-pad">
            <CardHeader title={t('Wardrobe')} icon="Shirt" subtitle={t('Tap an item you own to put it on. Tap again to take it off.')} action={<Link to="/rewards" className="text-sm font-semibold text-brand">{t('Visit shop')}</Link>} />
            <div className="mb-4 flex gap-2 overflow-x-auto pb-1 scrollbar-none" role="tablist" aria-label={t('Wardrobe slots')}>
              {MASCOT_SLOTS.map((s) => (
                <button key={s} type="button" role="tab" aria-selected={slot === s} onClick={() => setSlot(s)} className={cx('chip shrink-0', slot === s && 'chip-on')}>
                  <Icon name={SLOT_ICON[s]} className="h-3.5 w-3.5" />{t(SLOT_LABELS[s])}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {!REQUIRED.includes(slot) && (
                <button type="button" onClick={() => equipMascot(slot, undefined)} aria-pressed={!mascot.equipped[slot]}
                  className={cx('flex flex-col items-center gap-2 rounded-2xl border p-3 text-sm font-semibold transition', !mascot.equipped[slot] ? 'border-brand bg-brand-soft text-brand-strong' : 'border-border text-muted hover:text-fg')}>
                  <span className="grid aspect-square w-full place-items-center rounded-xl bg-sunken"><Icon name="X" className="h-8 w-8 text-subtle" /></span>
                  {t('Nothing')}
                </button>
              )}
              {slotItems.map((item) => {
                const has = owned.has(item.id);
                const on = mascot.equipped[slot] === item.id;
                const content = (
                  <>
                    <div className="relative w-full">
                      <Mascot mascot={{ color: mascot.color, equipped: { ...mascot.equipped, [slot]: item.id } }} mood={slot === 'celebration' ? 'celebrate' : 'idle'} size="100%" className={cx('block aspect-square w-full', !has && 'opacity-50 grayscale')} title={t(item.name)} />
                      {!has && <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-fg/80 text-bg"><Icon name="Lock" className="h-3 w-3" /></span>}
                      {on && <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-brand text-white"><Icon name="Check" className="h-3.5 w-3.5" /></span>}
                    </div>
                    <span className="text-sm font-semibold leading-tight">{t(item.name)}</span>
                    {has ? <span className="text-[11px] text-subtle">{on ? t('Wearing') : t('Owned')}</span> : <CoinAmount value={item.price} className="text-xs text-muted" />}
                  </>
                );
                return has ? (
                  <button key={item.id} type="button" aria-pressed={on} onClick={() => equipMascot(slot, on && !REQUIRED.includes(slot) ? undefined : item.id)}
                    className={cx('flex flex-col items-center gap-1.5 overflow-hidden rounded-2xl border p-2 text-center transition', on ? 'border-brand ring-2 ring-brand/30' : 'border-border hover:border-fg/20')}>
                    {content}
                  </button>
                ) : (
                  <Link key={item.id} to="/rewards" className="flex flex-col items-center gap-1.5 overflow-hidden rounded-2xl border border-dashed border-border p-2 text-center transition hover:border-fg/30" aria-label={t('{name}, locked. Get it in the shop for {price} coins', { name: t(item.name), price: item.price })}>
                    {content}
                  </Link>
                );
              })}
            </div>
          </Card>

          <Card className="card-pad">
            <CardHeader title={t('How {name} behaves', { name: mascot.name })} icon="Heart" />
            <ul className="grid gap-3 text-sm text-muted sm:grid-cols-2">
              <li className="flex gap-2"><Icon name="Dumbbell" className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{t('Lifts along with you during a workout.')}</li>
              <li className="flex gap-2"><Icon name="PartyPopper" className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{t('Celebrates finished activities, achievements and milestones.')}</li>
              <li className="flex gap-2"><Icon name="Moon" className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{t('Naps on rest days and late at night. Recovery is good!')}</li>
              <li className="flex gap-2"><Icon name="Smile" className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{t('Never gets sad or worn out when you take a break.')}</li>
              <li className="flex gap-2 sm:col-span-2"><Icon name="ShieldCheck" className="mt-0.5 h-4 w-4 shrink-0 text-go" />{t('Customisation is unlocked with FoundyCoins and levels only. It never depends on your weight, body measurements or appearance.')}</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
