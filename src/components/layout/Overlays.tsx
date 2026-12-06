import { t } from '@/i18n';
import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useUi } from '@/store/ui';
import { Icon } from '@/components/ui/Icon';
import { Button, cx } from '@/components/ui/primitives';
import { Mascot } from '@/components/mascot/Mascot';
import { useMascot } from '@/hooks/useData';
import { RARITY_META } from '@/domain/catalog/achievements';
import type { Rarity } from '@/domain/types';

export function Toaster() {
  const toasts = useUi((s) => s.toasts);
  const dismiss = useUi((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:left-auto sm:right-6 sm:top-auto sm:items-end" aria-live="polite" role="status">
      <AnimatePresence>
        {toasts.map((toastItem) => (
          <motion.div
            key={toastItem.id} layout initial={{ opacity: 0, y: -12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
            className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-border bg-elevated p-3 pr-2 shadow-pop"
          >
            <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl',
              toastItem.tone === 'xp' ? 'bg-iris-soft text-iris-ink' : toastItem.tone === 'success' ? 'bg-go-soft text-go-ink' : toastItem.tone === 'warn' ? 'bg-brand-soft text-brand-strong' : toastItem.tone === 'danger' ? 'bg-danger/10 text-danger' : 'bg-sunken text-muted')}>
              <Icon name={toastItem.icon ?? (toastItem.tone === 'danger' ? 'Info' : 'Sparkles')} className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 py-0.5">
              <p className="text-sm font-semibold">{toastItem.title}</p>
              {toastItem.body && <p className="text-xs text-muted">{toastItem.body}</p>}
            </div>
            <button type="button" onClick={() => dismiss(toastItem.id)} className="rounded-lg p-1 text-subtle hover:bg-sunken hover:text-fg" aria-label={t('Dismiss')}><Icon name="X" className="h-4 w-4" /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function Celebrations() {
  const list = useUi((s) => s.celebrations);
  const dismiss = useUi((s) => s.dismissCelebration);
  const mascot = useMascot();
  const current = list[0];
  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => dismiss(current.id), 5200);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && dismiss(current.id);
    document.addEventListener('keydown', key);
    return () => { clearTimeout(timer); document.removeEventListener('keydown', key); };
  }, [current, dismiss]);
  const rarity = current?.rarity ? RARITY_META[current.rarity as Rarity] : undefined;
  return (
    <AnimatePresence>
      {current && (
        <motion.div key={current.id} className="fixed inset-0 z-[70] grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/40" onClick={() => dismiss(current.id)} />
          <motion.div
            role="alertdialog" aria-labelledby="celebrate-title"
            className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-border bg-elevated text-center shadow-pop"
            initial={{ scale: 0.85, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            <div className="bg-brand-soft/60 pt-4">
              <Mascot mascot={mascot} mood="celebrate" size={168} className="mx-auto" />
            </div>
            <div className="p-5">
              <p className="eyebrow" style={rarity ? { color: rarity.color } : undefined}>
                {current.kind === 'achievement' ? t('{rarity} achievement unlocked', { rarity: t(rarity?.label ?? '') }) : current.kind === 'level' ? t('Level up') : current.kind === 'challenge' ? t('Challenge complete') : current.kind === 'milestone' ? t('Milestone reached') : current.kind === 'season' ? t('Season reward') : current.kind === 'workout' ? t('Nice work') : t('Enjoy!')}
              </p>
              <h2 id="celebrate-title" className="mt-1 text-2xl font-extrabold">{current.title}</h2>
              {current.subtitle && <p className="mt-1 text-sm text-muted">{current.subtitle}</p>}
              {(current.xp || current.coins) ? (
                <div className="mt-3 flex justify-center gap-2">
                  {!!current.xp && <span className="rounded-full bg-iris-soft px-3 py-1 text-sm font-bold text-iris-ink">+{current.xp} XP</span>}
                  {!!current.coins && <span className="flex items-center gap-1 rounded-full bg-[#FEF9C3] px-3 py-1 text-sm font-bold text-[#854D0E]"><Icon name="Coins" className="h-4 w-4" />+{current.coins}</span>}
                </div>
              ) : null}
              <Button variant="primary" className="mt-5 w-full" onClick={() => dismiss(current.id)} data-autofocus>{list.length > 1 ? t('Next ({n} more)', { n: list.length - 1 }) : t('Awesome!')}</Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function UpdatePrompt() {
  const { needRefresh: [needRefresh, setNeedRefresh], offlineReady: [offlineReady, setOfflineReady], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Check for updates hourly while the app stays open.
      if (reg) setInterval(() => { reg.update().catch(() => {}); }, 60 * 60 * 1000);
    },
  });
  useEffect(() => {
    if (!offlineReady) return;
    useUi.getState().toast({ title: t('Ready to work offline'), body: t('FoundyFit is installed on this device.'), tone: 'success', icon: 'Check' });
    setOfflineReady(false);
  }, [offlineReady, setOfflineReady]);
  if (!needRefresh) return null;
  return (
    <div className="fixed inset-x-3 bottom-24 z-[65] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-border bg-elevated p-3 shadow-pop lg:bottom-6" role="alert">
      <Icon name="Sparkles" className="h-5 w-5 shrink-0 text-brand" />
      <p className="flex-1 text-sm"><span className="font-semibold">{t('A new version is ready.')}</span>{' '}{t('Reload to update. Your data stays safe.')}</p>
      <Button size="sm" variant="ghost" onClick={() => setNeedRefresh(false)}>{t('Later')}</Button>
      <Button size="sm" variant="primary" onClick={() => updateServiceWorker(true)}>{t('Reload')}</Button>
    </div>
  );
}
