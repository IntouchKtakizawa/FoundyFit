import { describe, it, expect } from 'vitest';
import { activitiesToIcs, foldLine, escapeText } from '../ics';
import { extractWorkouts, parseHealthDate, parseWorkoutBlock, openExportXmlFromZip, categoryForType } from '../appleHealth';
import type { Activity } from '@/domain/types';
import { Blob as NodeBlob } from 'node:buffer';

const act = (p: Partial<Activity>): Activity => ({ id: 'a', name: 'Run', category: 'running', date: '2026-12-10', durationMin: 30, completedOn: [], skippedOn: [], createdAt: 0, updatedAt: 0, schemaVersion: 1, ...p });

describe('ics export', () => {
  it('exports upcoming and recurring activities with alarms, skipping past and completed one-offs', () => {
    const { ics, count } = activitiesToIcs([
      act({ id: 'up', startTime: '07:30' }),
      act({ id: 'past', date: '2026-11-01' }),
      act({ id: 'done', completedOn: ['2026-12-10'] }),
      act({ id: 'rec', date: '2026-11-02', recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 3] }, skippedOn: ['2026-11-09'] }),
    ], { leadMinutes: 15, today: '2026-12-06', now: 0 });
    expect(count).toBe(2);
    expect(ics).toContain('UID:up@foundyfit');
    expect(ics).toContain('DTSTART:20261210T073000');
    expect(ics).toContain('TRIGGER:-PT15M');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,WE');
    expect(ics).toContain('EXDATE;VALUE=DATE:20261109');
    expect(ics).not.toContain('UID:past@');
    expect(ics).not.toContain('UID:done@');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
  it('escapes and folds text', () => {
    expect(escapeText('a,b;c\nd')).toBe(String.raw`a\,b\;c\nd`);
    const folded = foldLine('SUMMARY:' + 'ランニング'.repeat(20));
    for (const line of folded.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});

const XML = `<?xml version="1.0"?><HealthData>
<Record type="HKQuantityTypeIdentifierStepCount" value="10"/>
<Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="31.5" durationUnit="min" totalDistance="5.2" totalDistanceUnit="km" sourceName="Watch" startDate="2026-12-01 07:30:00 +0700" endDate="2026-12-01 08:01:30 +0700"/>
<Workout workoutActivityType="HKWorkoutActivityTypeSwimming" duration="40" durationUnit="min" sourceName="Watch" startDate="2026-12-02 18:00:00 +0700" endDate="2026-12-02 18:40:00 +0700">
  <MetadataEntry key="HKIndoorWorkout" value="1"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceSwimming" startDate="x" endDate="y" sum="1500" unit="m"/>
</Workout>
<Workout workoutActivityType="HKWorkoutActivityTypeYoga" sourceName="Phone" startDate="2026-12-03 06:00:00 +0700" endDate="2026-12-03 06:20:00 +0700"/>
</HealthData>`;

async function* chunks(s: string, size: number) { for (let i = 0; i < s.length; i += size) yield s.slice(i, i + size); }

describe('apple health import', () => {
  it('parses dates with offsets', () => {
    expect(parseHealthDate('2026-12-01 07:30:00 +0700')?.toISOString()).toBe('2026-12-01T00:30:00.000Z');
  });
  it('extracts workouts across arbitrary chunk boundaries', async () => {
    for (const size of [7, 64, 100000]) {
      const ws = await extractWorkouts(chunks(XML, size));
      expect(ws.map((w) => w.category)).toEqual(['running', 'swimming', 'stretching']);
      expect(ws[0]).toMatchObject({ durationMin: 32, distanceKm: 5.2, name: 'Running' });
      expect(ws[1].distanceKm).toBe(1.5);
      expect(ws[2].durationMin).toBe(20);
    }
  });
  it('produces stable ids so re-imports dedupe', () => {
    const block = '<Workout workoutActivityType="HKWorkoutActivityTypeWalking" duration="10" durationUnit="min" startDate="2026-12-01 07:30:00 +0000" endDate="2026-12-01 07:40:00 +0000"/>';
    expect(parseWorkoutBlock(block)?.id).toBe(parseWorkoutBlock(block)?.id);
    expect(categoryForType('HKWorkoutActivityTypeSoccer')).toBe('sports');
  });
  it('reads export.xml out of a zip archive', async () => {
    const zip = makeStoredZip('apple_health_export/export.xml', new TextEncoder().encode(XML));
    const stream = await openExportXmlFromZip(new NodeBlob([zip]) as unknown as Blob);
    const ws = await extractWorkouts(stream);
    expect(ws).toHaveLength(3);
  });
});

// Minimal "stored" (uncompressed) zip writer for the test.
function makeStoredZip(name: string, data: Uint8Array): Uint8Array {
  const enc = new TextEncoder().encode(name);
  const local = new DataView(new ArrayBuffer(30));
  local.setUint32(0, 0x04034b50, true); local.setUint16(8, 0, true);
  local.setUint32(18, data.length, true); local.setUint32(22, data.length, true); local.setUint16(26, enc.length, true);
  const cd = new DataView(new ArrayBuffer(46));
  cd.setUint32(0, 0x02014b50, true); cd.setUint16(10, 0, true);
  cd.setUint32(20, data.length, true); cd.setUint32(24, data.length, true); cd.setUint16(28, enc.length, true); cd.setUint32(42, 0, true);
  const cdOffset = 30 + enc.length + data.length;
  const cdSize = 46 + enc.length;
  const eocd = new DataView(new ArrayBuffer(22));
  eocd.setUint32(0, 0x06054b50, true); eocd.setUint16(8, 1, true); eocd.setUint16(10, 1, true);
  eocd.setUint32(12, cdSize, true); eocd.setUint32(16, cdOffset, true);
  const parts = [new Uint8Array(local.buffer), enc, data, new Uint8Array(cd.buffer), enc, new Uint8Array(eocd.buffer)];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
