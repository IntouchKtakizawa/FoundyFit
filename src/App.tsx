import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { AppEffects } from '@/components/layout/AppEffects';
import { Celebrations, Toaster, UpdatePrompt } from '@/components/layout/Overlays';
import { QuickLog } from '@/components/activity/ActivityForm';
import { PageSkeleton } from '@/components/ui/primitives';
import { useData, useSettings } from '@/hooks/useData';
import { loadLang, resolveLang, type Lang } from '@/i18n';
import { useState } from 'react';
import { startScheduler } from '@/services/scheduler';
import { syncProgress } from '@/services/engine';

// Every page is lazy-loaded so the first paint only ships the shell.
const Onboarding = lazy(() => import('@/pages/Onboarding'));
const Overview = lazy(() => import('@/pages/Overview'));
const CalendarPage = lazy(() => import('@/pages/Calendar'));
const Workouts = lazy(() => import('@/pages/Workouts'));
const Wellness = lazy(() => import('@/pages/Wellness'));
const Challenges = lazy(() => import('@/pages/Challenges'));
const MascotPage = lazy(() => import('@/pages/MascotPage'));
const Achievements = lazy(() => import('@/pages/Achievements'));
const Rewards = lazy(() => import('@/pages/Rewards'));
const Reports = lazy(() => import('@/pages/Reports'));
const History = lazy(() => import('@/pages/History'));
const Settings = lazy(() => import('@/pages/Settings'));

function Shell() {
  useEffect(() => {
    startScheduler();
    syncProgress({ quiet: true });
  }, []);
  return (
    <Layout>
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/workouts" element={<Workouts />} />
          <Route path="/wellness" element={<Wellness />} />
          <Route path="/challenges" element={<Challenges />} />
          <Route path="/mascot" element={<MascotPage />} />
          <Route path="/achievements" element={<Achievements />} />
          <Route path="/rewards" element={<Rewards />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/history" element={<History />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <QuickLog />
    </Layout>
  );
}

export default function App() {
  // `null` = loaded and no profile yet; `undefined` = still loading.
  const profile = useData(async (r) => (await r.profile.get()) ?? null);
  const settings = useSettings();
  const want = resolveLang(settings.language ?? 'system');
  const [lang, setLang] = useState<Lang | null>(null);
  useEffect(() => {
    let alive = true;
    loadLang(want).then(() => alive && setLang(want)).catch(() => alive && setLang('en'));
    return () => { alive = false; };
  }, [want]);
  return (
    <AppEffects>
      {/* Remount on language change so every t() call re-renders. */}
      <HashRouter key={lang ?? 'loading'}>
        {profile === undefined || !lang ? (
          <div className="boot-splash" aria-label="Loading FoundyFit"><div className="boot-dot" /></div>
        ) : !profile?.onboardedAt ? (
          <Suspense fallback={<div className="boot-splash"><div className="boot-dot" /></div>}><Onboarding /></Suspense>
        ) : (
          <Shell />
        )}
        <Toaster />
        <Celebrations />
        <UpdatePrompt />
      </HashRouter>
    </AppEffects>
  );
}
