// Export, import and reset. Backups are plain JSON with a format marker and
// schema version so older files can be migrated forward on import.
import { db, ALL_TABLES, type TableName } from './db';
import { SCHEMA_VERSION } from '@/domain/types';
import { isDateKey } from '@/lib/date';
import { completedOccurrences } from '@/domain/stats';
import { categoryMeta } from '@/domain/catalog/activities';

export const BACKUP_FORMAT = 'foundyfit-backup';

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  tables: Partial<Record<TableName, unknown[]>>;
}

export async function exportBackup(appVersion: string): Promise<BackupFile> {
  const tables: BackupFile['tables'] = {};
  await db.transaction('r', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) tables[t] = await db.table(t).toArray();
  });
  return { format: BACKUP_FORMAT, schemaVersion: SCHEMA_VERSION, appVersion, exportedAt: new Date().toISOString(), tables };
}

export type ValidationResult =
  | { ok: true; backup: BackupFile; counts: Record<string, number>; warnings: string[] }
  | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Upgrades older backups to the current schema. Add a case per schema bump. */
export function migrateBackup(b: BackupFile): BackupFile {
  let out = b;
  // if (out.schemaVersion < 2) { out = migrate1to2(out); }
  out = { ...out, schemaVersion: SCHEMA_VERSION };
  return out;
}

const ID_REQUIRED: TableName[] = ['activities', 'workouts', 'templates', 'exercises', 'wellness', 'challenges', 'unlocks', 'ledger', 'purchases', 'inventory', 'rewards', 'milestones', 'notifications'];

export function validateBackup(raw: unknown): ValidationResult {
  if (!isObj(raw)) return { ok: false, error: 'This file is not a FoundyFit backup.' };
  if (raw.format !== BACKUP_FORMAT) return { ok: false, error: 'This file is not a FoundyFit backup (missing format marker).' };
  const v = Number(raw.schemaVersion);
  if (!Number.isInteger(v) || v < 1) return { ok: false, error: 'The backup has an invalid schema version.' };
  if (v > SCHEMA_VERSION) return { ok: false, error: `This backup was made by a newer FoundyFit (schema ${v}). Update the app, then try again.` };
  if (!isObj(raw.tables)) return { ok: false, error: 'The backup has no data tables.' };
  const warnings: string[] = [];
  const counts: Record<string, number> = {};
  const tables: BackupFile['tables'] = {};
  for (const [name, rows] of Object.entries(raw.tables)) {
    if (!(ALL_TABLES as readonly string[]).includes(name)) { warnings.push(`Ignored unknown table "${name}".`); continue; }
    if (!Array.isArray(rows)) return { ok: false, error: `Table "${name}" is not a list.` };
    const keyField = name === 'meta' ? 'key' : 'id';
    const clean = rows.filter((r) => isObj(r) && typeof r[keyField] === 'string' && (r[keyField] as string).length > 0);
    if (clean.length !== rows.length) warnings.push(`Skipped ${rows.length - clean.length} invalid row(s) in ${name}.`);
    if (name === 'activities') {
      const ok = clean.filter((r) => isDateKey(r.date) && typeof r.name === 'string');
      if (ok.length !== clean.length) warnings.push(`Skipped ${clean.length - ok.length} activity row(s) with invalid dates.`);
      for (const r of ok) {
        if (!Array.isArray(r.completedOn)) r.completedOn = [];
        if (!Array.isArray(r.skippedOn)) r.skippedOn = [];
      }
      tables[name] = ok;
    } else if (name === 'wellness') {
      tables[name] = clean.filter((r) => isDateKey(r.date));
    } else if (name === 'ledger') {
      // Ledger rows must have non-negative numeric rewards; never trust a file to mint coins.
      tables[name] = clean.filter((r) => Number.isFinite(r.xp) && Number.isFinite(r.coins) && (r.xp as number) >= 0 && (r.coins as number) >= 0);
    } else if (name === 'purchases') {
      tables[name] = clean.filter((r) => Number.isFinite(r.price) && (r.price as number) >= 0);
    } else {
      tables[name as TableName] = clean;
    }
    counts[name] = (tables[name as TableName] ?? []).length;
  }
  for (const t of ID_REQUIRED) if (!tables[t]) tables[t] = [];
  const backup = migrateBackup({ format: BACKUP_FORMAT, schemaVersion: v, appVersion: String(raw.appVersion ?? 'unknown'), exportedAt: String(raw.exportedAt ?? ''), tables });
  return { ok: true, backup, counts, warnings };
}

/** Replaces all local data with the backup in one transaction. */
export async function importBackup(backup: BackupFile): Promise<void> {
  await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) {
      await db.table(t).clear();
      const rows = backup.tables[t];
      if (rows?.length) await db.table(t).bulkPut(rows);
    }
  });
}

export async function resetAllData(): Promise<void> {
  await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) await db.table(t).clear();
  });
}

// ---------------------------------------------------------------- CSV
function csvCell(v: unknown): string {
  if (v === undefined || v === null) return '';
  let s = String(v);
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  return [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
}

export async function exportActivitiesCsv(from?: string, to?: string): Promise<string> {
  const acts = await db.activities.toArray();
  const occ = completedOccurrences(acts).filter((o) => (!from || o.date >= from) && (!to || o.date <= to));
  const byId = new Map(acts.map((a) => [a.id, a]));
  return toCsv(
    ['date', 'start_time', 'name', 'category', 'duration_min', 'distance_km', 'effort_rpe', 'notes'],
    occ.map((o) => {
      const a = byId.get(o.activityId);
      return [o.date, o.startTime ?? '', o.name, categoryMeta(o.category).label, o.durationMin, o.distanceKm || '', a?.rpe ?? '', a?.notes ?? ''];
    }),
  );
}

export async function exportWellnessCsv(from?: string, to?: string): Promise<string> {
  const rows = (await db.wellness.orderBy('date').toArray()).filter((w) => (!from || w.date >= from) && (!to || w.date <= to));
  return toCsv(
    ['date', 'sleep_hours', 'sleep_quality_1_5', 'hydration_glasses', 'energy_1_5', 'mood_1_5', 'soreness_1_5', 'resting_hr', 'rest_day', 'notes'],
    rows.map((w) => [w.date, w.sleepHours, w.sleepQuality, w.hydrationGlasses, w.energy, w.mood, w.soreness, w.restingHr, w.isRestDay ? 'yes' : '', w.notes]),
  );
}

export async function exportWorkoutsCsv(from?: string, to?: string): Promise<string> {
  const workouts = (await db.workouts.toArray()).filter((w) => w.status === 'completed' && (!from || w.date >= from) && (!to || w.date <= to));
  const custom = await db.exercises.toArray();
  const { EXERCISES } = await import('@/domain/catalog/exercises');
  const names = new Map([...EXERCISES, ...custom].map((e) => [e.id, e.name]));
  const rows: unknown[][] = [];
  for (const w of workouts) for (const e of w.exercises) e.sets.forEach((s, i) => {
    if (s.completed) rows.push([w.date, w.name, names.get(e.exerciseId) ?? e.exerciseId, i + 1, s.weightKg ?? '', s.reps ?? '', s.durationSec ?? '', s.distanceKm ?? '', s.rpe ?? '']);
  });
  return toCsv(['date', 'workout', 'exercise', 'set', 'weight_kg', 'reps', 'duration_sec', 'distance_km', 'effort_rpe'], rows);
}

export function downloadText(filename: string, text: string, mime = 'application/json') {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
