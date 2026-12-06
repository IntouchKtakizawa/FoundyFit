import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Reward, ShopItem, ShopSlot } from '@/domain/types';
import { SHOP_ITEMS, SHOP_MAP, SLOT_LABELS, isSeasonalAvailable } from '@/domain/catalog/shop';
import { RARITY_META } from '@/domain/catalog/achievements';
import { unlockedLevelTitles, COIN_RULES } from '@/domain/xp';
import { useBalance, useData, useInventory, useMascot, useProfile, useSettings, useXp } from '@/hooks/useData';
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Modal, PageHeader, cx } from '@/components/ui/primitives';
import { NumberInput, TextArea, TextInput } from '@/components/ui/fields';
import { Icon } from '@/components/ui/Icon';
import { Tabs, CoinAmount } from '@/components/gamification/Tabs';
import { ItemPreview, isMascotSlot } from '@/components/gamification/ItemPreview';
import { buyItem, deletePersonalReward, equipMascot, redeemPersonalReward, savePersonalReward, saveProfile, saveSettings } from '@/services/actions';
import { formatDateTime } from '@/lib/date';
import { useUi } from '@/store/ui';

type Tab = 'shop' | 'inventory' | 'personal' | 'history';
const SLOT_ORDER: ShopSlot[] = ['head', 'eyes', 'ears', 'body', 'feet', 'background', 'celebration', 'dashTheme', 'frame', 'title'];
const SLOT_ICON: Record<ShopSlot, string> = {
  head: 'Crown', eyes: 'Eye', ears: 'Music', body: 'Shirt', feet: 'Footprints', background: 'Mountain', celebration: 'PartyPopper', dashTheme: 'Palette', frame: 'Star', title: 'Award',
};
const EMOJIS = ['🎬', '🍿', '🎮', '📚', '🛁', '🎧', '🌳', '☕', '🎨', '🧘', '🎟️', '🛍️'];

export default function Rewards() {
  const [tab, setTab] = useState<Tab>('shop');
  const balance = useBalance() ?? 0;
  const inventory = useInventory() ?? [];
  const purchases = useData((r) => r.rewards.purchases()) ?? [];
  const personal = useData((r) => r.personalRewards.list()) ?? [];

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Earned, never bought" title="Rewards" subtitle="Spend FoundyCoins on fun cosmetics, or set up treats of your own." />

      <Card className="card-pad flex flex-wrap items-center gap-5">
        <div className="grid h-16 w-16 place-items-center rounded-2xl bg-[#FEF9C3] dark:bg-[#422006]"><Icon name="Coins" className="h-8 w-8 text-[#EAB308]" /></div>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">FoundyCoins balance</p>
          <p className="num text-4xl font-extrabold">{balance.toLocaleString()}</p>
        </div>
        <div className="grid min-w-[240px] flex-1 gap-1.5 text-sm text-muted sm:max-w-md">
          <p className="flex items-center gap-2"><Icon name="CheckCircle2" className="h-4 w-4 text-go" />Activities, check-ins and rest days (+{COIN_RULES.checkin}–{COIN_RULES.recovery})</p>
          <p className="flex items-center gap-2"><Icon name="Flag" className="h-4 w-4 text-brand" />Challenges, milestones and season tiers</p>
          <p className="flex items-center gap-2"><Icon name="Award" className="h-4 w-4 text-iris" />Achievements (+10 to +150)</p>
        </div>
      </Card>

      <div className="flex gap-3 rounded-2xl border border-border bg-surface p-3 text-sm text-muted">
        <Icon name="ShieldCheck" className="mt-0.5 h-5 w-5 shrink-0 text-go" />
        <p>Everything here is cosmetic and paid for with coins you earn in the app. <b className="text-fg">No real money, no loot boxes, no random rewards.</b> You always see exactly what you get.</p>
      </div>

      <Tabs label="Rewards views" value={tab} onChange={setTab} tabs={[
        { value: 'shop', label: 'Shop', icon: 'Store' },
        { value: 'inventory', label: 'Inventory', icon: 'ShoppingBag', count: inventory.length },
        { value: 'personal', label: 'Personal rewards', icon: 'Gift', count: personal.filter((p) => p.status === 'available').length },
        { value: 'history', label: 'History', icon: 'History', count: purchases.length },
      ]} />

      {tab === 'shop' && <Shop balance={balance} owned={new Set(inventory.map((i) => i.id))} />}
      {tab === 'inventory' && <Inventory owned={new Set(inventory.map((i) => i.id))} goShop={() => setTab('shop')} />}
      {tab === 'personal' && <PersonalRewards rewards={personal} balance={balance} />}
      {tab === 'history' && (
        <Card className="card-pad">
          <CardHeader title="Purchase history" icon="History" subtitle="Every coin you've spent, newest first." />
          {purchases.length ? (
            <div className="divide-y divide-border">
              {[...purchases].sort((a, b) => b.createdAt - a.createdAt).map((p) => (
                <div key={p.id} className="flex items-center gap-3 py-3 text-sm">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-sunken text-muted"><Icon name={p.itemId.startsWith('reward:') ? 'Gift' : SLOT_ICON[SHOP_MAP[p.itemId]?.slot ?? 'title']} className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.label}</span><span className="text-xs text-subtle">{formatDateTime(p.createdAt)} · {p.itemId.startsWith('reward:') ? 'Personal reward' : SLOT_LABELS[SHOP_MAP[p.itemId]?.slot ?? 'title']}</span></span>
                  <span className="num font-semibold text-muted">−{p.price}</span>
                </div>
              ))}
            </div>
          ) : <EmptyState icon="ShoppingBag" title="No purchases yet" body="Items you buy and rewards you redeem will be listed here." />}
        </Card>
      )}
    </div>
  );
}

function Shop({ balance, owned }: { balance: number; owned: Set<string> }) {
  const xp = useXp();
  const mascot = useMascot();
  const profile = useProfile();
  const [slot, setSlot] = useState<ShopSlot | 'all'>('all');
  const [selected, setSelected] = useState<ShopItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const items = SHOP_ITEMS.filter((i) => !i.free && (slot === 'all' || i.slot === slot));
  const slots = SLOT_ORDER.filter((s) => SHOP_ITEMS.some((i) => i.slot === s && !i.free));

  return (
    <div>
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1 scrollbar-none" role="group" aria-label="Filter by type">
        <button type="button" className={cx('chip shrink-0', slot === 'all' && 'chip-on')} aria-pressed={slot === 'all'} onClick={() => setSlot('all')}>Everything</button>
        {slots.map((s) => <button key={s} type="button" aria-pressed={slot === s} className={cx('chip shrink-0', slot === s && 'chip-on')} onClick={() => setSlot(s)}><Icon name={SLOT_ICON[s]} className="h-3.5 w-3.5" />{SLOT_LABELS[s]}</button>)}
      </div>
      {(slot === 'all' ? slots : [slot]).map((s) => {
        const group = items.filter((i) => i.slot === s);
        if (!group.length) return null;
        return (
          <section key={s} className="mb-6">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Icon name={SLOT_ICON[s]} className="h-4 w-4 text-brand" />{SLOT_LABELS[s]}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {group.map((item) => {
                const isOwned = owned.has(item.id);
                const levelLocked = !!item.requiresLevel && xp.level < item.requiresLevel;
                const seasonal = !isSeasonalAvailable(item);
                const r = RARITY_META[item.rarity];
                return (
                  <button key={item.id} type="button" onClick={() => { setError(''); setSelected(item); }}
                    className="card group flex flex-col overflow-hidden text-left transition hover:-translate-y-0.5 hover:shadow-pop" aria-label={`${item.name}, ${item.price} coins${isOwned ? ', owned' : ''}`}>
                    <div className="relative grid place-items-center bg-sunken/60 p-3">
                      <ItemPreview item={item} mascot={mascot} avatar={profile?.avatar} size={112} className={cx((levelLocked || seasonal) && !isOwned && 'opacity-60')} />
                      {isOwned && <span className="absolute right-2 top-2 rounded-full bg-go px-2 py-0.5 text-[10px] font-bold text-white">Owned</span>}
                      {!isOwned && levelLocked && <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-fg/80 px-2 py-0.5 text-[10px] font-bold text-bg"><Icon name="Lock" className="h-3 w-3" />Lv {item.requiresLevel}</span>}
                      {item.seasonal && !isOwned && <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-surface/90 px-2 py-0.5 text-[10px] font-bold"><Icon name="Snowflake" className="h-3 w-3 text-[#0EA5E9]" />{item.seasonal}</span>}
                    </div>
                    <div className="flex flex-1 flex-col p-3">
                      <span className="text-sm font-semibold leading-tight">{item.name}</span>
                      <span className="mt-1 flex items-center justify-between gap-2">
                        <Badge color={r.color}>{r.label}</Badge>
                        <CoinAmount value={item.price} className={cx('text-sm', !isOwned && item.price > balance && 'text-subtle')} />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.name ?? ''} description={selected?.description} size="sm"
        footer={selected && (() => {
          const isOwned = owned.has(selected.id);
          const levelLocked = !!selected.requiresLevel && xp.level < selected.requiresLevel;
          const seasonal = !isSeasonalAvailable(selected);
          const short = selected.price - balance;
          return (
            <>
              <Button onClick={() => setSelected(null)}>{isOwned ? 'Close' : 'Cancel'}</Button>
              {isOwned ? (
                <Link to={isMascotSlot(selected.slot) ? '/mascot' : '/rewards'} onClick={() => setSelected(null)} className="inline-flex h-10 items-center rounded-xl bg-brand-soft px-4 text-sm font-semibold text-brand-strong">Already yours</Link>
              ) : (
                <Button variant="primary" icon="ShoppingBag" loading={busy} disabled={levelLocked || seasonal || short > 0} onClick={async () => {
                  setBusy(true); setError('');
                  try {
                    const res = await buyItem(selected);
                    if (res.ok) setSelected(null); else setError(res.message);
                  } finally { setBusy(false); }
                }}>Buy for {selected.price}</Button>
              )}
            </>
          );
        })()}>
        {selected && (
          <div className="flex flex-col items-center gap-4">
            <ItemPreview item={selected} mascot={mascot} avatar={profile?.avatar} size={180} className="overflow-hidden rounded-[28px]" />
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Badge color={RARITY_META[selected.rarity].color}>{RARITY_META[selected.rarity].label}</Badge>
              <Badge>{SLOT_LABELS[selected.slot]}</Badge>
              {selected.requiresLevel && <Badge>Level {selected.requiresLevel}+</Badge>}
            </div>
            {!owned.has(selected.id) && (
              <div className="w-full rounded-2xl bg-sunken p-3 text-sm">
                <div className="flex justify-between"><span className="text-muted">Price</span><CoinAmount value={selected.price} /></div>
                <div className="mt-1 flex justify-between"><span className="text-muted">Your balance</span><CoinAmount value={balance} /></div>
                <div className="mt-1 flex justify-between border-t border-border pt-1"><span className="text-muted">After purchase</span><span className="num font-semibold">{Math.max(0, balance - selected.price).toLocaleString()}</span></div>
              </div>
            )}
            {!owned.has(selected.id) && selected.requiresLevel && xp.level < selected.requiresLevel && <p className="text-sm text-muted">Reach level {selected.requiresLevel} to unlock this. You're level {xp.level}.</p>}
            {!owned.has(selected.id) && !isSeasonalAvailable(selected) && <p className="text-sm text-muted">This seasonal item is available in {selected.seasonal}.</p>}
            {!owned.has(selected.id) && selected.price > balance && <p className="text-sm text-muted">You need {selected.price - balance} more FoundyCoins. Keep moving and checking in!</p>}
            {error && <p className="text-sm font-medium text-danger" role="alert">{error}</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}

function Inventory({ owned, goShop }: { owned: Set<string>; goShop: () => void }) {
  const mascot = useMascot();
  const profile = useProfile();
  const settings = useSettings();
  const xp = useXp();
  const levelTitles = unlockedLevelTitles(xp.level);
  const items = SHOP_ITEMS.filter((i) => owned.has(i.id));
  const isEquipped = (i: ShopItem) => isMascotSlot(i.slot) ? mascot?.equipped?.[i.slot] === i.id : i.slot === 'dashTheme' ? settings.dashTheme === i.id : i.slot === 'frame' ? (profile?.frameId ?? 'frame-none') === i.id : profile?.titleId === i.id;
  const toggle = async (i: ShopItem) => {
    const on = isEquipped(i);
    if (isMascotSlot(i.slot)) await equipMascot(i.slot, on ? undefined : i.id);
    else if (i.slot === 'dashTheme') await saveSettings({ dashTheme: on ? 'theme-classic' : i.id });
    else if (i.slot === 'frame') await saveProfile({ frameId: on ? 'frame-none' : i.id });
    else await saveProfile({ titleId: on ? 'title-fresh-starter' : i.id });
    useUi.getState().toast({ title: on ? `${i.name} removed` : `${i.name} equipped`, tone: 'success', icon: 'Check' });
  };
  if (!items.length) return <Card className="card-pad"><EmptyState icon="ShoppingBag" title="Your inventory is empty" action={<Button variant="primary" onClick={goShop}>Visit the shop</Button>} /></Card>;
  return (
    <div className="space-y-6">
      {SLOT_ORDER.map((s) => {
        const group = items.filter((i) => i.slot === s);
        const titles = s === 'title' ? levelTitles : [];
        if (!group.length && !titles.length) return null;
        return (
          <section key={s}>
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Icon name={SLOT_ICON[s]} className="h-4 w-4 text-brand" />{SLOT_LABELS[s]}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {titles.map((t) => {
                const on = profile?.titleId === t.id;
                return (
                  <div key={t.id} className={cx('card flex flex-col items-center gap-2 p-3 text-center', on && 'ring-2 ring-brand')}>
                    <div className="grid h-24 w-full place-items-center rounded-2xl bg-iris-soft"><span className="font-display text-sm font-extrabold text-iris-ink">“{t.name}”</span></div>
                    <span className="text-xs text-subtle">Level {t.level} title</span>
                    <Button size="sm" variant={on ? 'soft' : 'secondary'} className="w-full" disabled={on} onClick={() => saveProfile({ titleId: t.id })}>{on ? 'Equipped' : 'Equip'}</Button>
                  </div>
                );
              })}
              {group.map((i) => {
                const on = isEquipped(i);
                const canUnequip = !(i.slot === 'dashTheme' && i.id === 'theme-classic') && !(i.slot === 'frame' && i.id === 'frame-none');
                return (
                  <div key={i.id} className={cx('card flex flex-col items-center gap-2 p-3 text-center', on && 'ring-2 ring-brand')}>
                    <ItemPreview item={i} mascot={mascot} avatar={profile?.avatar} size={96} className="overflow-hidden rounded-2xl" />
                    <span className="text-sm font-semibold leading-tight">{i.name}</span>
                    <Button size="sm" variant={on ? 'soft' : 'secondary'} className="w-full" icon={on ? 'Check' : undefined} disabled={on && !canUnequip} onClick={() => toggle(i)} aria-pressed={on}>
                      {on ? (canUnequip ? 'Equipped · remove' : 'Equipped') : 'Equip'}
                    </Button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function PersonalRewards({ rewards, balance }: { rewards: Reward[]; balance: number }) {
  const [editing, setEditing] = useState<Reward | 'new' | null>(null);
  const [redeeming, setRedeeming] = useState<Reward | null>(null);
  const [deleting, setDeleting] = useState<Reward | null>(null);
  const [error, setError] = useState('');
  const available = rewards.filter((r) => r.status === 'available').sort((a, b) => a.cost - b.cost);
  const redeemed = rewards.filter((r) => r.status === 'redeemed').sort((a, b) => (b.redeemedAt ?? 0) - (a.redeemedAt ?? 0));
  return (
    <div className="space-y-5">
      <Card className="card-pad">
        <CardHeader title="Treat yourself" icon="Gift" subtitle="Create rewards that mean something to you, like a movie night or a new book, and redeem them with coins."
          action={<Button size="sm" variant="soft" icon="Plus" onClick={() => setEditing('new')}>New reward</Button>} />
        {available.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {available.map((r) => {
              const pct = r.cost ? Math.min(1, balance / r.cost) : 1;
              return (
                <div key={r.id} className="rounded-2xl border border-border p-4">
                  <div className="flex items-start gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-2xl" aria-hidden>{r.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{r.title}</p>
                      {r.description && <p className="mt-0.5 text-xs text-muted">{r.description}</p>}
                      <CoinAmount value={r.cost} className="mt-1 text-sm" />
                    </div>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunken"><div className="h-full rounded-full bg-[#EAB308]" style={{ width: `${pct * 100}%` }} /></div>
                  <div className="mt-3 flex gap-1">
                    <Button size="sm" variant="primary" icon="Gift" disabled={r.cost > balance} onClick={() => { setError(''); setRedeeming(r); }}>{r.cost > balance ? `${r.cost - balance} to go` : 'Redeem'}</Button>
                    <Button size="icon" variant="ghost" icon="Pencil" aria-label={`Edit ${r.title}`} onClick={() => setEditing(r)} className="ml-auto" />
                    <Button size="icon" variant="ghost" icon="Trash2" aria-label={`Delete ${r.title}`} onClick={() => setDeleting(r)} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : <EmptyState icon="Gift" title="No personal rewards yet" body="Real-world treats you set for yourself. FoundyFit just keeps track. You decide what you've earned." action={<Button variant="primary" icon="Plus" onClick={() => setEditing('new')}>Create a reward</Button>} />}
      </Card>
      {redeemed.length > 0 && (
        <Card className="card-pad">
          <CardHeader title="Redeemed" icon="CheckCircle2" />
          <div className="divide-y divide-border">
            {redeemed.map((r) => (
              <div key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="text-xl" aria-hidden>{r.emoji}</span>
                <span className="flex-1 font-medium">{r.title}</span>
                <span className="text-xs text-subtle">{r.redeemedAt ? formatDateTime(r.redeemedAt) : ''}</span>
                <Button size="icon" variant="ghost" icon="Trash2" aria-label={`Delete ${r.title}`} onClick={() => setDeleting(r)} />
              </div>
            ))}
          </div>
        </Card>
      )}
      <RewardForm open={editing !== null} reward={editing === 'new' ? undefined : editing ?? undefined} onClose={() => setEditing(null)} />
      <Modal open={!!redeeming} onClose={() => setRedeeming(null)} title="Redeem this reward?" size="sm"
        footer={<><Button onClick={() => setRedeeming(null)}>Cancel</Button><Button variant="primary" icon="Gift" onClick={async () => {
          const res = await redeemPersonalReward(redeeming!);
          if (res.ok) setRedeeming(null); else setError(res.message);
        }}>Redeem for {redeeming?.cost}</Button></>}>
        {redeeming && (
          <div className="text-center">
            <p className="text-5xl" aria-hidden>{redeeming.emoji}</p>
            <p className="mt-2 font-semibold">{redeeming.title}</p>
            <p className="mt-1 text-sm text-muted">{redeeming.cost} FoundyCoins will be spent. Balance afterwards: {Math.max(0, balance - redeeming.cost)}.</p>
            {error && <p className="mt-2 text-sm font-medium text-danger" role="alert">{error}</p>}
          </div>
        )}
      </Modal>
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete reward?" confirmLabel="Delete"
        body={<p>“{deleting?.title}” will be removed.{deleting?.status === 'redeemed' ? ' Coins already spent are not refunded.' : ''}</p>} onConfirm={() => deletePersonalReward(deleting!.id)} />
    </div>
  );
}

function RewardForm({ open, reward, onClose }: { open: boolean; reward?: Reward; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('🎬');
  const [cost, setCost] = useState<number | undefined>(150);
  const [description, setDescription] = useState('');
  const [lastKey, setLastKey] = useState<string | null>(null);
  const key = open ? reward?.id ?? 'new' : null;
  if (key !== lastKey) {
    setLastKey(key);
    if (open) { setTitle(reward?.title ?? ''); setEmoji(reward?.emoji ?? '🎬'); setCost(reward?.cost ?? 150); setDescription(reward?.description ?? ''); }
  }
  const valid = title.trim().length > 0 && (cost ?? -1) >= 0;
  return (
    <Modal open={open} onClose={onClose} title={reward ? 'Edit reward' : 'New personal reward'} size="sm"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!valid} onClick={async () => { await savePersonalReward({ id: reward?.id, title, emoji, cost: cost ?? 0, description: description.trim() || undefined }); onClose(); }}>Save</Button></>}>
      <div className="space-y-4">
        <TextInput label="Reward" placeholder="e.g. Movie night" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} />
        <div>
          <p className="label">Icon</p>
          <div className="flex flex-wrap gap-1.5">
            {EMOJIS.map((e) => <button key={e} type="button" aria-pressed={emoji === e} aria-label={`Icon ${e}`} onClick={() => setEmoji(e)} className={cx('grid h-10 w-10 place-items-center rounded-xl text-xl', emoji === e ? 'bg-brand-soft ring-2 ring-brand' : 'bg-sunken')}>{e}</button>)}
          </div>
        </div>
        <NumberInput label="Cost" value={cost} onChange={setCost} min={0} max={100000} suffix="coins" hint="Pick a cost that feels earned, not out of reach." />
        <TextArea label="Note (optional)" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={140} />
      </div>
    </Modal>
  );
}
