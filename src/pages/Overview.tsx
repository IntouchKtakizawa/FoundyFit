import { useState } from 'react';
import { t } from '@/i18n';
import { motion } from 'framer-motion';
import type { WidgetId } from '@/domain/types';
import { DEFAULT_WIDGETS } from '@/domain/defaults';
import { useSettings } from '@/hooks/useData';
import { saveSettings } from '@/services/actions';
import { Button, cx } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { WIDGETS, WIDGET_META } from '@/components/dashboard/widgets';

export default function Overview() {
  const settings = useSettings();
  const [editing, setEditing] = useState(false);
  // Keep any widgets added in later versions visible even if an old layout is saved.
  const order = [...settings.dashboard.order.filter((w) => w in WIDGETS), ...DEFAULT_WIDGETS.filter((w) => !settings.dashboard.order.includes(w))];
  const hidden = settings.dashboard.hidden;
  const visible = order.filter((w) => !hidden.includes(w));

  const save = (o: WidgetId[], h: WidgetId[]) => saveSettings({ dashboard: { order: o, hidden: h } });
  const move = (id: WidgetId, dir: -1 | 1) => {
    const vis = visible.slice();
    const i = vis.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= vis.length) return;
    [vis[i], vis[j]] = [vis[j], vis[i]];
    save([...vis, ...order.filter((w) => hidden.includes(w))], hidden);
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-end gap-2">
        {editing && <Button size="sm" variant="ghost" icon="RotateCcw" onClick={() => save([...DEFAULT_WIDGETS], [])}>{t('Reset layout')}</Button>}
        <Button size="sm" variant={editing ? 'primary' : 'secondary'} icon={editing ? 'Check' : 'LayoutDashboard'} onClick={() => setEditing((v) => !v)}>
          {editing ? t('Done') : t('Customise')}
        </Button>
      </div>

      {editing && hidden.length > 0 && (
        <div className="mb-4 rounded-2xl border border-dashed border-border p-3">
          <p className="eyebrow mb-2">{t('Hidden widgets')}</p>
          <div className="flex flex-wrap gap-2">
            {hidden.map((w) => (
              <button key={w} type="button" className="chip" onClick={() => save(order, hidden.filter((h) => h !== w))}>
                <Icon name="Eye" className="h-3.5 w-3.5" />{t('Show {title}', { title: t(WIDGET_META[w].title) })}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {visible.map((id, i) => {
          const W = WIDGETS[id];
          return (
            <motion.div key={id} layout transition={{ type: 'spring', stiffness: 400, damping: 36 }} className={cx('relative min-w-0', WIDGET_META[id].span, editing && 'rounded-2xl outline-dashed outline-2 outline-offset-4 outline-brand/40')}>
              {editing && (
                <div className="absolute -top-3 right-3 z-10 flex items-center gap-1 rounded-full border border-border bg-elevated p-1 shadow-pop">
                  <span className="px-2 text-[11px] font-semibold text-muted">{t(WIDGET_META[id].title)}</span>
                  <button type="button" className="grid h-7 w-7 place-items-center rounded-full hover:bg-sunken disabled:opacity-30" disabled={i === 0} onClick={() => move(id, -1)} aria-label={t('Move {title} up', { title: t(WIDGET_META[id].title) })}><Icon name="ChevronLeft" className="h-4 w-4 rotate-90" /></button>
                  <button type="button" className="grid h-7 w-7 place-items-center rounded-full hover:bg-sunken disabled:opacity-30" disabled={i === visible.length - 1} onClick={() => move(id, 1)} aria-label={t('Move {title} down', { title: t(WIDGET_META[id].title) })}><Icon name="ChevronRight" className="h-4 w-4 rotate-90" /></button>
                  <button type="button" className="grid h-7 w-7 place-items-center rounded-full hover:bg-sunken" onClick={() => save(order, [...hidden, id])} aria-label={t('Hide {title}', { title: t(WIDGET_META[id].title) })}><Icon name="EyeOff" className="h-4 w-4" /></button>
                </div>
              )}
              <div className={cx(editing && 'pointer-events-none select-none opacity-90')}>
                <W />
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
