import { t } from '@/i18n';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { NAV } from './nav';
import { Icon } from '@/components/ui/Icon';
import { Button, cx } from '@/components/ui/primitives';
import { Avatar } from '@/components/ui/Avatar';
import { useBalance, useNotifications, useProfile, useSettings, useXp } from '@/hooks/useData';
import { useUi } from '@/store/ui';
import { repos } from '@/data';
import { saveSettings } from '@/services/actions';
import { formatDateTime } from '@/lib/date';
import { LEVEL_TITLES } from '@/domain/xp';
import { SHOP_MAP } from '@/domain/catalog/shop';

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label={t('FoundyFit home')}>
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-9 w-9 rounded-xl" />
      {!compact && (
        <span className="leading-none">
          <span className="font-display text-lg font-extrabold tracking-tight">{t('Foundy')}<span className="text-brand">{t('Fit')}</span></span>
          <span className="mt-0.5 block text-[10px] font-medium text-subtle">{t('by DevFoundy')}</span>
        </span>
      )}
    </Link>
  );
}

export function titleName(id?: string) {
  return t(LEVEL_TITLES.find((x) => x.id === id)?.name ?? SHOP_MAP[id ?? '']?.name ?? 'Fresh Starter');
}

function Sidebar() {
  const xp = useXp();
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-surface/70 px-3 pb-4 pt-5 lg:flex">
      <div className="px-2"><Logo /></div>
      <nav className="mt-6 flex-1 space-y-0.5 overflow-y-auto" aria-label={t('Main')}>
        {NAV.map((n) => (
          <NavLink
            key={n.to} to={n.to} end={n.to === '/'}
            className={({ isActive }) => cx(
              'group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition',
              isActive ? 'bg-brand-soft text-brand-strong' : 'text-muted hover:bg-sunken hover:text-fg',
            )}
          >
            {({ isActive }) => (<><Icon name={n.icon} className={cx('h-[18px] w-[18px]', isActive ? 'text-brand' : 'text-subtle group-hover:text-fg')} />{t(n.label)}</>)}
          </NavLink>
        ))}
      </nav>
      <div className="mt-4 rounded-2xl border border-border bg-bg p-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold">{t('Level {n}', { n: xp.level })}</span>
          <span className="num text-subtle">{xp.into}/{xp.span} XP</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-sunken">
          <motion.div className="h-full rounded-full bg-iris" initial={false} animate={{ width: `${Math.round(xp.pct * 100)}%` }} />
        </div>
        <p className="mt-2 text-[11px] text-subtle">{t('FoundyFit 1.1 · The Foundation Update')}</p>
      </div>
    </aside>
  );
}

function BottomNav() {
  const [more, setMore] = useState(false);
  const openQuickLog = useUi((s) => s.openQuickLog);
  const loc = useLocation();
  useEffect(() => setMore(false), [loc.pathname]);
  const main = NAV.filter((n) => ['/', '/calendar', '/workouts'].includes(n.to));
  const rest = NAV.filter((n) => !['/', '/calendar', '/workouts'].includes(n.to));
  const item = 'flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold';
  return (
    <>
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur lg:hidden" aria-label={t('Main')}>
        <div className="mx-auto flex max-w-lg items-stretch px-2">
          {main.slice(0, 2).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => cx(item, isActive ? 'text-brand' : 'text-subtle')}>
              <Icon name={n.icon} className="h-[22px] w-[22px]" />{n.label === 'Overview' ? t('Home') : t(n.label)}
            </NavLink>
          ))}
          <div className="flex flex-1 items-start justify-center">
            <button type="button" onClick={() => openQuickLog()} className="-mt-5 grid h-14 w-14 place-items-center rounded-2xl bg-brand text-white shadow-brand transition active:scale-95" aria-label={t('Log an activity')}>
              <Icon name="Plus" className="h-7 w-7" />
            </button>
          </div>
          {main.slice(2).map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => cx(item, isActive ? 'text-brand' : 'text-subtle')}>
              <Icon name={n.icon} className="h-[22px] w-[22px]" />{t(n.label)}
            </NavLink>
          ))}
          <button type="button" className={cx(item, more || rest.some((r) => loc.pathname.startsWith(r.to)) ? 'text-brand' : 'text-subtle')} onClick={() => setMore(true)} aria-expanded={more}>
            <Icon name="Layers" className="h-[22px] w-[22px]" />{t('More')}
          </button>
        </div>
      </nav>
      <AnimatePresence>
        {more && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMore(false)} />
            <motion.div className="safe-bottom absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-border bg-elevated p-4" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 34 }} role="dialog" aria-label={t('More pages')}>
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
              <div className="grid grid-cols-3 gap-2">
                {rest.map((n) => (
                  <NavLink key={n.to} to={n.to} className={({ isActive }) => cx('flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center text-xs font-semibold', isActive ? 'border-brand bg-brand-soft text-brand-strong' : 'border-border bg-surface')}>
                    <Icon name={n.icon} className="h-5 w-5" />{t(n.label)}
                  </NavLink>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

function NotificationCenter() {
  const open = useUi((s) => s.notificationsOpen);
  const setOpen = useUi((s) => s.setNotificationsOpen);
  const list = useNotifications() ?? [];
  const navigate = useNavigate();
  const [confirmClear, setConfirmClear] = useState(false);
  useEffect(() => {
    if (!open) { setConfirmClear(false); return; }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, setOpen]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div className="absolute inset-0 bg-black/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.aside
            className="safe-top absolute inset-y-0 right-0 flex w-full max-w-sm flex-col border-l border-border bg-elevated shadow-pop"
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            role="dialog" aria-label={t('Notifications')}
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-lg font-bold">{t('Notifications')}</h2>
              <div className="flex items-center gap-1">
                <Button size="sm" variant="ghost" icon="Check" onClick={() => repos.notifications.markAllRead()} disabled={!list.some((n) => !n.read)}>{t('Mark all read')}</Button>
                <Button size="icon" variant="ghost" icon="X" onClick={() => setOpen(false)} aria-label={t('Close notifications')} />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              {!list.length && (
                <div className="px-6 py-16 text-center text-sm text-muted">
                  <Icon name="BellRing" className="mx-auto mb-3 h-8 w-8 text-subtle" />
                  {t('All caught up. Reminders, achievements and rewards will appear here.')}
                </div>
              )}
              {list.map((n) => (
                <button
                  key={n.id} type="button"
                  className={cx('flex w-full gap-3 rounded-xl p-3 text-left transition hover:bg-sunken', !n.read && 'bg-brand-soft/40')}
                  onClick={() => { repos.notifications.markRead(n.id); if (n.link) { navigate(n.link); setOpen(false); } }}
                >
                  <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-brand')} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{n.title}</span>
                    <span className="mt-0.5 block text-xs text-muted">{n.body}</span>
                    <span className="mt-1 block text-[11px] text-subtle">{formatDateTime(n.createdAt)}</span>
                  </span>
                </button>
              ))}
            </div>
            <div className="safe-bottom flex items-center justify-between gap-2 border-t border-border px-4 py-3">
              <Link to="/settings#notifications" onClick={() => setOpen(false)} className="text-xs font-semibold text-brand">{t('Notification settings')}</Link>
              {confirmClear ? (
                <span className="flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setConfirmClear(false)}>{t('Keep')}</Button>
                  <Button size="sm" variant="danger" onClick={async () => { await repos.notifications.clear(); setConfirmClear(false); }}>{t('Clear all')}</Button>
                </span>
              ) : (
                <Button size="sm" variant="ghost" icon="Trash2" disabled={!list.length} onClick={() => setConfirmClear(true)}>{t('Clear history')}</Button>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

function ProfileMenu() {
  const profile = useProfile();
  const settings = useSettings();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', key); };
  }, [open]);
  const nextTheme = settings.theme === 'light' ? 'dark' : settings.theme === 'dark' ? 'system' : 'light';
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 rounded-full p-0.5 transition hover:bg-sunken" aria-haspopup="menu" aria-expanded={open} aria-label={t('Profile menu')}>
        <Avatar id={profile?.avatar} frame={profile?.frameId} size={34} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div role="menu" className="absolute right-0 top-12 z-40 w-64 rounded-2xl border border-border bg-elevated p-2 shadow-pop" initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }}>
            <div className="flex items-center gap-3 rounded-xl p-2">
              <Avatar id={profile?.avatar} frame={profile?.frameId} size={40} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{profile?.displayName || t('Friend')}</p>
                <p className="truncate text-xs text-subtle">{titleName(profile?.titleId)}</p>
              </div>
            </div>
            <div className="my-1 h-px bg-border" />
            {[
              { to: '/settings#profile', label: 'Edit profile', icon: 'User' },
              { to: '/mascot', label: 'Customise mascot', icon: 'Smile' },
              { to: '/rewards', label: 'Rewards & shop', icon: 'Store' },
              { to: '/settings', label: 'Settings', icon: 'Settings' },
            ].map((i) => (
              <Link key={i.to} to={i.to} role="menuitem" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-sunken">
                <Icon name={i.icon} className="h-4 w-4 text-subtle" />{t(i.label)}
              </Link>
            ))}
            <button type="button" role="menuitem" className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-sunken" onClick={() => saveSettings({ theme: nextTheme })}>
              <Icon name={settings.theme === 'dark' ? 'Moon' : settings.theme === 'light' ? 'Sun' : 'Smartphone'} className="h-4 w-4 text-subtle" />
              {t('Theme:')}{' '}<span className="text-muted">{t(settings.theme === 'system' ? 'Auto' : settings.theme === 'dark' ? 'Dark' : 'Light')}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TopBar() {
  const xp = useXp();
  const balance = useBalance() ?? 0;
  const unread = (useNotifications() ?? []).filter((n) => !n.read).length;
  const setOpen = useUi((s) => s.setNotificationsOpen);
  const openQuickLog = useUi((s) => s.openQuickLog);
  return (
    <header className="safe-top sticky top-0 z-30 border-b border-border/70 bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 sm:px-6">
        <div className="lg:hidden"><Logo compact /></div>
        <div className="flex-1" />
        <Link to="/achievements" className="hidden items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1 pr-3 text-xs font-semibold sm:flex" aria-label={t('Level {n}, {xp} XP', { n: xp.level, xp: xp.total })}>
          <span className="grid h-6 w-6 place-items-center rounded-full bg-iris text-[11px] font-bold text-white">{xp.level}</span>
          <span className="num">{xp.total.toLocaleString()} XP</span>
        </Link>
        <Link to="/rewards" className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold" aria-label={`${balance} FoundyCoins`}>
          <Icon name="Coins" className="h-4 w-4 text-[#EAB308]" />
          <span className="num">{balance.toLocaleString()}</span>
        </Link>
        <Button variant="primary" size="sm" icon="Plus" className="hidden lg:inline-flex" onClick={() => openQuickLog()}>{t('Log activity')}</Button>
        <button type="button" onClick={() => setOpen(true)} className="relative grid h-10 w-10 place-items-center rounded-xl text-muted transition hover:bg-sunken hover:text-fg" aria-label={unread ? t('Notifications, {n} unread', { n: unread }) : t('Notifications')}>
          <Icon name="Bell" className="h-5 w-5" />
          {unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
        </button>
        <ProfileMenu />
      </div>
    </header>
  );
}

function OfflinePill() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  if (online) return null;
  return <div className="fixed left-1/2 top-16 z-40 -translate-x-1/2 rounded-full bg-fg px-3 py-1 text-xs font-semibold text-bg shadow-pop">{t('Offline · everything still works and saves on this device')}</div>;
}

export function Layout({ children }: { children: ReactNode }) {
  const loc = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [loc.pathname]);
  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">{t('Skip to content')}</a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <OfflinePill />
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-5 sm:px-6 lg:pb-12">
          <motion.div key={loc.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: 'easeOut' }}>
            {children}
          </motion.div>
        </main>
      </div>
      <BottomNav />
      <NotificationCenter />
    </div>
  );
}
