import { repos } from '@/data';
import { SCHEMA_VERSION, type NotificationCategory, type UserSettings } from '@/domain/types';
import { timeToMinutes } from '@/lib/date';

export function inQuietHours(settings: UserSettings, now = new Date()): boolean {
  const q = settings.notifications.quietHours;
  if (!q.enabled) return false;
  const s = timeToMinutes(q.start), e = timeToMinutes(q.end);
  if (s === null || e === null || s === e) return false;
  const m = now.getHours() * 60 + now.getMinutes();
  return s < e ? m >= s && m < e : m >= s || m < e;
}

export const browserNotificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

export async function requestBrowserPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!browserNotificationsSupported()) return 'unsupported';
  if (Notification.permission === 'granted' || Notification.permission === 'denied') return Notification.permission;
  return Notification.requestPermission();
}

/**
 * Adds an in-app notification (deduplicated by id) and, when the user has
 * allowed it, shows a browser notification. Browser notifications only fire
 * while FoundyFit is open: 1.0 has no push server.
 */
export async function notify(id: string, category: NotificationCategory, title: string, body: string, link?: string): Promise<boolean> {
  const settings = await repos.settings.get();
  if (!settings.notifications.enabled || !settings.notifications.categories[category]) return false;
  const added = await repos.notifications.add({ id, category, title, body, link, createdAt: Date.now(), read: false, schemaVersion: SCHEMA_VERSION });
  if (!added) return false;
  if (settings.notifications.browser && browserNotificationsSupported() && Notification.permission === 'granted' && !inQuietHours(settings)) {
    try {
      const reg = await navigator.serviceWorker?.getRegistration?.();
      const icon = `${import.meta.env.BASE_URL}icons/icon-192.png`;
      if (reg?.showNotification) await reg.showNotification(title, { body, icon, tag: id });
      else new Notification(title, { body, icon, tag: id });
    } catch {
      /* the in-app notification is enough */
    }
  }
  return true;
}
