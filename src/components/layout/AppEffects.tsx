import { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import type { ReactNode } from 'react';
import { useSettings } from '@/hooks/useData';
import { setFormatLocale } from '@/lib/date';
import { langLocale, resolveLang } from '@/i18n';

/** Applies settings to the document and mirrors them to localStorage for flash-free boot. */
export function AppEffects({ children }: { children: ReactNode }) {
  const s = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = s.theme === 'dark' || (s.theme === 'system' && mq.matches);
      root.classList.toggle('dark', dark);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#141414' : '#F97316');
    };
    apply();
    mq.addEventListener('change', apply);
    try { localStorage.setItem('foundyfit:theme', s.theme); } catch { /* private mode */ }
    return () => mq.removeEventListener('change', apply);
  }, [s.theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.dash = s.dashTheme;
    if (s.accessibility.motion === 'reduced') root.dataset.motion = 'reduced'; else delete root.dataset.motion;
    if (s.accessibility.highContrast) root.dataset.contrast = 'high'; else delete root.dataset.contrast;
    const size = s.accessibility.fontScale === 'sm' ? '15px' : s.accessibility.fontScale === 'lg' ? '18px' : '16px';
    root.style.fontSize = size;
    const lang = resolveLang(s.language ?? 'system');
    // "Match device" formats follow the chosen interface language (e.g. th-TH shows Buddhist-era years).
    setFormatLocale(s.locale && s.locale !== 'system' ? s.locale : lang === 'en' ? undefined : langLocale(lang));
    root.lang = lang;
    try {
      localStorage.setItem('foundyfit:dashTheme', s.dashTheme);
      localStorage.setItem('foundyfit:motion', s.accessibility.motion);
      localStorage.setItem('foundyfit:fontScale', size);
      localStorage.setItem('foundyfit:contrast', s.accessibility.highContrast ? 'high' : 'normal');
    } catch { /* ignore */ }
  }, [s.dashTheme, s.accessibility.motion, s.accessibility.highContrast, s.accessibility.fontScale, s.locale, s.language]);

  const reduced = s.accessibility.motion === 'reduced' ? 'always' : s.accessibility.motion === 'full' ? 'never' : 'user';
  return <MotionConfig reducedMotion={reduced}>{children}</MotionConfig>;
}
