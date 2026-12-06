// Apple Health import. Web apps can't access HealthKit, but the iPhone Health
// app can export everything (Profile → Export All Health Data → export.zip).
// This module reads <Workout> entries from that export entirely on-device,
// streaming so multi-hundred-megabyte files never sit in memory at once.
import type { ActivityCategory } from '@/domain/types';
import { toDateKey, type DateKey } from './date';
import { hashString } from './id';

export interface HealthWorkout {
  id: string; // deterministic, so re-importing the same export never duplicates
  type: string; // e.g. HKWorkoutActivityTypeRunning
  name: string;
  category: ActivityCategory;
  date: DateKey;
  startTime: string;
  durationMin: number;
  distanceKm?: number;
  source?: string;
}

const CATEGORY_BY_TYPE: Record<string, ActivityCategory> = {
  Walking: 'walking', Hiking: 'walking', Running: 'running', Swimming: 'swimming', Cycling: 'cycling', HandCycling: 'cycling',
  TraditionalStrengthTraining: 'gym', FunctionalStrengthTraining: 'gym', CrossTraining: 'gym', HighIntensityIntervalTraining: 'gym',
  CoreTraining: 'gym', Elliptical: 'gym', StairClimbing: 'gym', Stairs: 'gym', Rowing: 'gym', StepTraining: 'gym', JumpRope: 'gym', Kickboxing: 'gym', Boxing: 'gym',
  Yoga: 'stretching', Flexibility: 'stretching', Pilates: 'stretching', MindAndBody: 'stretching', Cooldown: 'stretching', TaiChi: 'mobility', PreparationAndRecovery: 'mobility',
  Soccer: 'sports', Basketball: 'sports', Tennis: 'sports', Badminton: 'sports', Volleyball: 'sports', Baseball: 'sports', Softball: 'sports',
  TableTennis: 'sports', AmericanFootball: 'sports', AustralianFootball: 'sports', Rugby: 'sports', Hockey: 'sports', Golf: 'sports',
  Cricket: 'sports', Squash: 'sports', Handball: 'sports', Lacrosse: 'sports', Pickleball: 'sports', RacquetBall: 'sports', MartialArts: 'sports',
  Climbing: 'sports', Skating: 'sports', SnowSports: 'sports', DownhillSkiing: 'sports', CrossCountrySkiing: 'sports', Snowboarding: 'sports',
  SurfingSports: 'sports', WaterSports: 'sports', Paddling: 'sports', Sailing: 'sports', Dance: 'other', SocialDance: 'other', CardioDance: 'other',
  MixedCardio: 'other', MixedMetabolicCardioTraining: 'other', Play: 'other', Fitness: 'other', Other: 'other',
};

export function categoryForType(type: string): ActivityCategory {
  return CATEGORY_BY_TYPE[type.replace('HKWorkoutActivityType', '')] ?? 'other';
}

export function humanizeType(type: string): string {
  const raw = type.replace('HKWorkoutActivityType', '') || 'Workout';
  if (raw === 'HighIntensityIntervalTraining') return 'HIIT';
  return raw.replace(/([a-z])([A-Z])/g, '$1 $2');
}

function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/(\w+)="([^"]*)"/g)) out[m[1]] = m[2].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  return out;
}

/** Health dates look like "2026-12-01 07:30:12 +0700". */
export function parseHealthDate(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2}) ([+-])(\d{2})(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, se, sign, oh, om] = m;
  const offset = (Number(oh) * 60 + Number(om)) * (sign === '+' ? 1 : -1);
  return new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +se) - offset * 60000);
}

function toKm(v: number, unit?: string): number {
  switch (unit) {
    case 'mi': return v * 1.609344;
    case 'm': return v / 1000;
    case 'yd': return v * 0.0009144;
    case 'ft': return v * 0.0003048;
    default: return v; // km
  }
}

function toMinutes(v: number, unit?: string): number {
  if (unit === 's') return v / 60;
  if (unit === 'hr' || unit === 'h') return v * 60;
  return v; // min
}

/** Parses one <Workout …>…</Workout> (or self-closing) block. */
export function parseWorkoutBlock(block: string): HealthWorkout | null {
  const open = /^<Workout\b[^>]*>/.exec(block)?.[0];
  if (!open) return null;
  const a = attrs(open);
  const start = parseHealthDate(a.startDate ?? '');
  if (!start || !a.workoutActivityType) return null;
  let durationMin = a.duration ? toMinutes(Number(a.duration), a.durationUnit) : NaN;
  if (!Number.isFinite(durationMin)) {
    const end = parseHealthDate(a.endDate ?? '');
    durationMin = end ? (end.getTime() - start.getTime()) / 60000 : 0;
  }
  let distance = a.totalDistance ? toKm(Number(a.totalDistance), a.totalDistanceUnit) : undefined;
  if (distance === undefined) {
    // Newer exports keep distance in <WorkoutStatistics type="…Distance…" sum="…" unit="…"/>.
    for (const m of block.matchAll(/<WorkoutStatistics\b[^>]*>/g)) {
      const s = attrs(m[0]);
      if (/Distance/.test(s.type ?? '') && s.sum) { distance = toKm(Number(s.sum), s.unit); break; }
    }
  }
  const date = toDateKey(start);
  const startTime = `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`;
  return {
    id: `ah_${hashString(`${a.workoutActivityType}|${a.startDate}`).toString(36)}`,
    type: a.workoutActivityType,
    name: humanizeType(a.workoutActivityType),
    category: categoryForType(a.workoutActivityType),
    date,
    startTime,
    durationMin: Math.max(0, Math.round(durationMin)),
    distanceKm: distance !== undefined && Number.isFinite(distance) && distance > 0 ? Math.round(distance * 100) / 100 : undefined,
    source: a.sourceName,
  };
}

/**
 * Scans streamed XML text for workouts. Keeps only the unfinished tail of the
 * buffer between chunks, so memory stays small regardless of file size.
 */
export async function extractWorkouts(text: ReadableStream<string> | AsyncIterable<string>, onProgress?: (n: number) => void): Promise<HealthWorkout[]> {
  const out: HealthWorkout[] = [];
  let buf = '';
  const iterable: AsyncIterable<string> = Symbol.asyncIterator in (text as object)
    ? (text as AsyncIterable<string>)
    : readerIterable(text as ReadableStream<string>);
  for await (const chunk of iterable) {
    buf += chunk;
    for (;;) {
      const s = buf.indexOf('<Workout ');
      if (s < 0) { buf = buf.slice(Math.max(0, buf.length - 16)); break; }
      const openEnd = buf.indexOf('>', s);
      if (openEnd < 0) { buf = buf.slice(s); break; }
      let end: number;
      if (buf[openEnd - 1] === '/') end = openEnd + 1;
      else {
        const close = buf.indexOf('</Workout>', openEnd);
        if (close < 0) { buf = buf.slice(s); break; }
        end = close + '</Workout>'.length;
      }
      const w = parseWorkoutBlock(buf.slice(s, end));
      if (w) { out.push(w); onProgress?.(out.length); }
      buf = buf.slice(end);
    }
    // Guard against pathological input never closing a tag.
    if (buf.length > 4_000_000) buf = buf.slice(-16);
  }
  return out;
}

async function* readerIterable(stream: ReadableStream<string>): AsyncIterable<string> {
  const reader = stream.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      yield value;
    }
  } finally {
    reader.releaseLock();
  }
}

// ---------------------------------------------------------------- zip
/** Finds `apple_health_export/export.xml` inside export.zip and returns a decompressed text stream. */
export async function openExportXmlFromZip(file: Blob): Promise<ReadableStream<string>> {
  const u32 = (v: DataView, o: number) => v.getUint32(o, true);
  const u16 = (v: DataView, o: number) => v.getUint16(o, true);
  const tailSize = Math.min(file.size, 65_557 + 20);
  const tail = new DataView(await file.slice(file.size - tailSize).arrayBuffer());
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not-zip');
  let cdSize = u32(tail, eocd + 12);
  let cdOffset = u32(tail, eocd + 16);
  if (cdOffset === 0xffffffff || cdSize === 0xffffffff) {
    // Zip64: the locator sits just before the EOCD record.
    const loc = eocd - 20;
    if (loc < 0 || u32(tail, loc) !== 0x07064b50) throw new Error('not-zip');
    const z64Off = Number(tail.getBigUint64(loc + 8, true));
    const z64 = new DataView(await file.slice(z64Off, z64Off + 56).arrayBuffer());
    cdSize = Number(z64.getBigUint64(40, true));
    cdOffset = Number(z64.getBigUint64(48, true));
  }
  const cd = new DataView(await file.slice(cdOffset, cdOffset + cdSize).arrayBuffer());
  const dec = new TextDecoder();
  for (let p = 0; p + 46 <= cd.byteLength && u32(cd, p) === 0x02014b50;) {
    const method = u16(cd, p + 10);
    let comp = u32(cd, p + 20);
    const uncomp = u32(cd, p + 24);
    const nameLen = u16(cd, p + 28), extraLen = u16(cd, p + 30), commentLen = u16(cd, p + 32);
    let localOff = u32(cd, p + 42);
    const name = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen));
    if (comp === 0xffffffff || localOff === 0xffffffff || uncomp === 0xffffffff) {
      let e = p + 46 + nameLen;
      const end = e + extraLen;
      while (e + 4 <= end) {
        const id = u16(cd, e), size = u16(cd, e + 2);
        if (id === 0x0001) {
          let q = e + 4;
          if (uncomp === 0xffffffff) q += 8;
          if (comp === 0xffffffff) { comp = Number(cd.getBigUint64(q, true)); q += 8; }
          if (localOff === 0xffffffff) localOff = Number(cd.getBigUint64(q, true));
        }
        e += 4 + size;
      }
    }
    if (/(^|\/)export\.xml$/.test(name)) {
      const lh = new DataView(await file.slice(localOff, localOff + 30).arrayBuffer());
      if (u32(lh, 0) !== 0x04034b50) throw new Error('not-zip');
      const start = localOff + 30 + u16(lh, 26) + u16(lh, 28);
      const bytes = file.slice(start, start + comp).stream();
      if (method === 0) return bytes.pipeThrough(new TextDecoderStream());
      if (method === 8) {
        const inflated = bytes.pipeThrough(new DecompressionStream('deflate-raw') as unknown as TransformStream<Uint8Array, Uint8Array>) as ReadableStream<Uint8Array>;
        return inflated.pipeThrough(new TextDecoderStream() as unknown as TransformStream<Uint8Array, string>);
      }
      throw new Error('unsupported-compression');
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error('no-export-xml');
}

export async function readHealthExport(file: File, onProgress?: (n: number) => void): Promise<HealthWorkout[]> {
  const isZip = /\.zip$/i.test(file.name) || file.type === 'application/zip';
  const stream = isZip ? await openExportXmlFromZip(file) : file.stream().pipeThrough(new TextDecoderStream());
  const all = await extractWorkouts(stream, onProgress);
  const seen = new Set<string>();
  return all.filter((w) => (seen.has(w.id) ? false : (seen.add(w.id), true))).sort((a, b) => a.date.localeCompare(b.date));
}
