# Changelog

All notable changes to FoundyFit are documented here. FoundyFit follows [Semantic Versioning](https://semver.org/).

## [1.1.0] — 2026-12-06

### Added
- **Japanese and Thai.** The whole interface, every catalog (exercises, achievements, challenges, shop) and all notifications are translated. Choose the language during onboarding or in Settings → Language & units; dates and numbers follow it (Thai shows Buddhist-era years).
- **Reminders when the app is closed.** "Add to my calendar app" exports planned activities as an .ics file with alarms (recurring plans included), so the phone or computer calendar delivers reminders even while FoundyFit is closed.
- **Apple Health import.** Import workouts from the Health app's "Export All Health Data" file (export.zip or export.xml). Parsing is streamed and happens only on the device; re-importing never creates duplicates.

### Changed
- A workout can't be finished until at least one set is ticked; the finish dialog offers "Discard instead". Empty sessions are no longer logged or rewarded.

## [1.0.0] — 2026-12-06 — The Foundation Update

First public release.

### Added
- Interactive onboarding: name, avatar, favourite activities, goals, units, week start, mascot, theme and optional reminders.
- Customisable Overview dashboard with 13 widgets (reorder, hide, restore).
- Interactive calendar with month, week, day and agenda views, filters, recurring plans with per-occurrence completion, editing and deletion.
- Workout logger: exercise library, custom exercises, routines, live sessions with timer and rest timer, history and per-exercise performance.
- Private wellness journal: sleep, hydration, energy, mood, soreness, resting heart rate, rest days and notes, with charts, comparisons, summaries and heatmap.
- Gamification: XP with daily cap, levels and titles, monthly seasons, 46 achievements, daily/weekly/monthly/custom challenges, personal milestones.
- FoundyCoins, cosmetic shop, inventory, equipping and personal rewards.
- "Foundy", an original animated SVG mascot with outfits, accessories, backgrounds and celebrations.
- Reports with selectable and custom date ranges, period comparison and CSV/JSON export.
- Local notification centre, browser notifications with categories and quiet hours, reminder scheduler.
- Activity History timeline with search, filters and date ranges.
- Settings: profile, appearance, units, date format, notifications, accessibility, dashboard, data export/import/backup, reset, privacy and about.
- Installable, offline-capable PWA with update prompt; GitHub Pages deployment workflow.
- Repository interfaces and documented Firestore schema to prepare for FoundyFit 2.0.
