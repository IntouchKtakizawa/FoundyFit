# FoundyFit

**Get active. Level up. Together.**

FoundyFit is a playful, privacy-first fitness and wellness app by **DevFoundy**. It combines workout tracking, an interactive activity calendar, a private wellness journal and a gentle gamification layer (XP, levels, achievements, challenges, FoundyCoins and a customisable cartoon mascot), all in an installable Progressive Web App that works offline.

**Version 1.1.0 — The Foundation Update.** Available in English, Japanese and Thai.
Live: https://intouchktakizawa.github.io/FoundyFit/

> FoundyFit is not a medical device and does not provide medical advice or diagnoses. It rewards showing up, variety and rest, and never scores body measurements, food intake or missed workouts.

---

## Features

| Area | What you can do |
|---|---|
| **Onboarding** | Name, avatar, favourite activities, units, wellness goals, mascot name and colour, theme and optional reminders. Optional steps can be skipped and changed later. |
| **Overview** | Greeting, date, level and XP, weekly overview, upcoming plans, recent activity, active challenges, mascot, recent achievements, quick check-in, recovery status, calendar preview, personal milestones, activity mix. Widgets can be reordered, hidden and restored. |
| **Calendar** | Month, week, day and agenda views; previous/next/today; category and status filters; add, edit, complete and delete activities; recurring plans (daily / weekly on chosen days / monthly, with end date or count) with per-occurrence completion and "this / this and future / all" deletion; day detail panel and day notes. |
| **Workouts** | 60+ exercise library with search, category and muscle filters; custom exercises; routines (templates); live sessions with timer, optional rest timer, set checkboxes, weight/reps/time/distance, notes and perceived effort; duplicate past workouts; history and per-exercise performance (display only, no progression pressure). |
| **Wellness** | Optional sleep, sleep quality, hydration, energy, mood, soreness, resting heart rate, rest days and notes. Line and bar charts, weekly comparison, monthly summary, heatmap and editable history. |
| **Challenges** | Daily, weekly and monthly offers with adjustable targets, custom challenges, reminders, history. Leaving is always free. |
| **XP & levels** | XP for balanced participation with a daily cap; earned XP is never removed. Level titles, monthly seasons with tiers. |
| **Achievements** | 46 original achievements across five rarities, each with icon, condition, XP and coin reward, unlock date and progress. |
| **Rewards** | FoundyCoins, a cosmetic shop (mascot outfits and accessories, backgrounds, celebrations, dashboard themes, profile frames, titles), inventory and equipping, purchase confirmation, personal rewards you define yourself. No real money, no loot boxes. |
| **Mascot** | "Foundy", an original SVG character with idle, wave, silly, celebrate, exercise and sleep animations, seven colours and 7 accessory slots. Foundy reacts to activity, rest and wins, and never looks sad. |
| **Reports** | 7 / 30 / 90 days, this year, all time or custom range; period comparison; activity by day/week/month; category breakdown; heatmap; sleep, energy and recovery trends; exercise history; challenge and achievement history; CSV and JSON export. |
| **Notifications** | Local notification centre; optional browser notifications with category toggles, quiet hours and lead time; reminders for planned activities, daily movement, challenges, weekly reports and recovery. **Add to my calendar app** exports plans as .ics with alarms so reminders arrive even when FoundyFit is closed. |
| **History** | A searchable, filterable timeline of activities, workouts, check-ins, achievements, level-ups, purchases and challenges. |
| **Settings** | Profile, theme, units, week start, date/number format, notifications, accessibility (motion, text size, contrast), dashboard, export/import/backup, reset with typed confirmation, privacy, devices and about. |
| **Languages** | English, Japanese (日本語) and Thai (ไทย) for the entire interface and catalogs; dates and numbers follow the language. |
| **Apple Health import** | Import workouts from the Health app's export (export.zip or export.xml), parsed on-device, de-duplicated on re-import. |
| **PWA** | Installable on iPhone (Add to Home Screen) and desktop browsers, offline after first load, update prompt. |

## Getting started

Requirements: Node.js 22 (see `.nvmrc`) and npm.

```bash
npm install
npm run dev        # http://localhost:5173
```

### Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run typecheck` | TypeScript, no emit |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Vitest in watch mode |
| `npm run build` | Typecheck and produce a production build in `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run icons` | Regenerate the PNG/SVG app icons (no native dependencies) |

## Deployment

The build is fully static. `BASE_PATH` sets the public path.

**GitHub Pages (configured).** `.github/workflows/deploy.yml` typechecks, tests, builds with `BASE_PATH=/<repo>/` and deploys on every push to `main`. Enable Pages with *Source: GitHub Actions*.

**Cloudflare Pages.** Build command `npm run build`, output directory `dist`, environment variable `BASE_PATH=/` (or leave unset). `public/_headers` adds security headers.

**Any static host.** `BASE_PATH=/ npm run build` and upload `dist/`. The app uses `HashRouter`, so no rewrite rules are needed.

## Architecture

```
src/
  domain/        Pure TypeScript: models, catalogs, XP rules, recurrence, stats, challenges (unit-tested)
  data/          IndexedDB (Dexie) schema, repository interfaces + local implementations, backup/import
  services/      User actions, progress engine, notifications, reminder scheduler
  store/         Zustand: UI/session state only (toasts, celebrations, modals)
  hooks/         useData(): live repository queries for components
  components/    UI kit, layout, mascot, charts, feature components
  pages/         Lazy-loaded routes
```

- **One source of truth.** Domain data lives in IndexedDB and is read through repository interfaces with live queries; Zustand only holds UI state.
- **Repositories.** `src/data/repositories/types.ts` defines interfaces for profiles, settings, activities, workouts, templates, exercises, wellness, challenges, achievements, rewards (ledger, purchases, inventory), personal rewards, milestones, mascot, notifications and family groups. `local.ts` implements them with Dexie. `src/data/index.ts` is the single switch point for a future cloud data source.
- **Derived progress.** Achievements, challenges and reports are computed from source records (`domain/stats.ts`, `domain/challenges.ts`), so editing or deleting an entry can't double-count.
- **Reward ledger.** XP and coins are append-only ledger rows keyed by deterministic idempotency keys (`activity:<id>:<date>`, `checkin:<date>`, `recovery:<date>`, `achievement:<id>`, `challenge:<id>` …). Completing, un-completing and re-completing never re-awards; un-completing never deducts. Participation XP is capped at 150 per day (coins at 30); achievements, challenges and milestones are one-time rewards.
- **Coins.** Balance = ledger coins − purchases, checked and written in one IndexedDB transaction; a purchase can never make the balance negative, and an owned item can't be bought twice.
- **Dates.** All day keys are local `YYYY-MM-DD` strings (`src/lib/date.ts`), never derived from UTC.
- **Recurring activities** store a rule and are expanded per view window; completion is tracked per occurrence date.
- **Performance.** Every page is lazy-loaded; React, charts, motion and data libraries are split into separate chunks; mascot animations are CSS and respect reduced motion.

## Data storage

IndexedDB database `foundyfit` (Dexie schema version 1). Every record carries `id`, `createdAt`, `updatedAt` and `schemaVersion`.

| Table | Contents |
|---|---|
| `profile`, `settings`, `mascot` | Single records (`me`, `settings`, `mascot`) |
| `activities` | Calendar entries (one-off or recurring) with `completedOn[]` / `skippedOn[]` |
| `workouts`, `templates`, `exercises` | Sessions, routines and custom exercises |
| `wellness` | One check-in per local date |
| `challenges`, `unlocks`, `milestones` | Joined challenges, achievement unlocks, personal milestones |
| `ledger`, `purchases`, `inventory`, `rewards` | XP/coin ledger, coin spending, owned items, personal rewards |
| `notifications`, `meta` | Notification centre, internal markers |

**Backups** (`Settings → Your data`) are JSON files with a `format` marker and `schemaVersion`. Imports are validated (format, schema version, row shape, dates, non-negative rewards), migrated forward via `migrateBackup()`, previewed, and only applied after confirmation. CSV exports neutralise spreadsheet formula injection.

**Migrations.** Add `this.version(n).stores(...).upgrade(...)` in `src/data/db.ts` and a matching step in `migrateBackup()` whenever the schema changes, and bump `SCHEMA_VERSION`.

## Testing

```bash
npm test
```

Vitest covers local date arithmetic, recurrence expansion, the XP curve and daily cap, ledger idempotency, coin transactions (no negative balances, no double purchases, invalid prices), backup validation, derived stats, challenge progress and catalog integrity (≥ 40 achievements, sane challenge bounds, valid prices). Repository tests run against `fake-indexeddb`. CI runs typecheck and tests before every deploy.

## Firebase migration plan (FoundyFit 2.0)

1.0 deliberately ships without Firebase. The plan:

1. **Auth.** Firebase Authentication with Google sign-in. Anonymous local use remains possible.
2. **Cloud repositories.** Implement each interface in `src/data/repositories/types.ts` with Firestore (`createFirestoreRepositories(uid)`), and return a cloud `DataSource` from `src/data/index.ts` after sign-in. `observe()` maps to `onSnapshot`; `rewards.award()` and `rewards.buy()` become Firestore transactions so idempotency and non-negative balances hold server-side.
3. **Offline-to-cloud migration.** On first sign-in, read the local export (`exportBackup()`), upload in batches keyed by existing ids (ids are already globally unique), mark the device as migrated, keep local data as an offline cache via Firestore persistence.
4. **Real-time sync & cross-device.** Firestore offline persistence plus snapshot listeners; `updatedAt` gives last-write-wins per document.
5. **Storage.** Firebase Storage only for optional user uploads (e.g. profile photos) in `users/{uid}/…`.
6. **Security rules.** Users read/write only `users/{uid}/**`; ledger entries are created only through validated writes (non-negative, unique id); family data is readable by members and writable per role; wellness data is never shared unless the user opts in per category.

### Proposed Firestore schema

```
users/{uid}                          profile, settings, mascot (fields)
users/{uid}/activities/{activityId}
users/{uid}/workouts/{workoutId}
users/{uid}/templates/{templateId}
users/{uid}/exercises/{exerciseId}
users/{uid}/wellness/{YYYY-MM-DD}    private by default
users/{uid}/challenges/{challengeId}
users/{uid}/unlocks/{achievementId}
users/{uid}/ledger/{idempotencyKey}  append-only
users/{uid}/purchases/{purchaseId}
users/{uid}/inventory/{itemId}
users/{uid}/rewards/{rewardId}
users/{uid}/milestones/{milestoneId}
users/{uid}/notifications/{id}

families/{familyId}                  name, inviteCode, adminIds[], memberIds[], createdAt
families/{familyId}/members/{uid}    role, displayName, avatar, sharing {activities, achievements, challenges}
families/{familyId}/feed/{eventId}   derived timeline events members chose to share
families/{familyId}/challenges/{id}  cooperative / individual family challenges
families/{familyId}/seasons/{YYYY-MM} season standings by participation XP only
invites/{code}                       familyId, expiresAt
```

## Apple Health & Apple Watch

Live HealthKit access requires a **native Apple app** with the HealthKit entitlement, which a web app or PWA can't have. FoundyFit therefore supports Apple Health through its **export file**: on iPhone, Health → profile → *Export All Health Data*, then *Settings → Devices & cloud → Import Apple Health export* in FoundyFit.

- `src/lib/appleHealth.ts` streams `export.xml` (directly, or out of `export.zip` via `DecompressionStream`, including Zip64), so large exports never sit in memory.
- Only `<Workout>` records are read; workout types map to FoundyFit categories, and distance comes from `totalDistance` or `WorkoutStatistics`.
- Ids are derived from type + start time, so re-importing the same or a newer export never duplicates.
- Imported workouts count toward stats, achievements and challenges, but don't earn per-activity XP.

Automatic background sync would need a native companion app implementing the same repositories.

## Notifications

Browser notifications are shown only after you allow them, and only while FoundyFit is open (as a tab or installed app); there's no push server. For reminders while the app is closed, **Add to my calendar app** (Calendar page or Settings → Notifications) exports planned activities as an iCalendar file (`src/lib/ics.ts`) with `RRULE` recurrences, `EXDATE` skips and a `VALARM` at your reminder lead time. The device's calendar then delivers the alarms. On iPhone, in-app system notifications require adding FoundyFit to the Home Screen (iOS 16.4+).

## Languages

`src/i18n` uses English source strings as keys (`t('Log activity')`), so anything untranslated falls back to English. Dictionaries live in `src/i18n/locales/<lang>/<area>.ts` and are lazy-loaded per language. A test checks that every translation is non-empty, keeps the same `{placeholders}`, and that Japanese and Thai cover the same areas. In development, `window.__ffMissing` lists strings rendered without a translation.

## Future multiplayer roadmap (FoundyFit 2.0)

- Google sign-in and cross-device sync
- Private family groups with invitation codes and administrators
- Unlimited family participants
- Individual and cooperative challenges, team achievements, monthly seasons
- Activity-based leaderboards (participation XP and active days only, never weight, body fat, appearance, food or excessive exercise)
- Shared family calendar and activity feed built on the existing History timeline
- Reactions and encouragement, custom family rewards
- Real-time synchronisation

Health and wellness information stays private by default. 1.0 contains no fake multiplayer data and no simulated sync.

## License

MIT © DevFoundy
