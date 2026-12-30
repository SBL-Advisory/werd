/**
 * @jest-environment node
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { syncAzkarWidgets, syncWidgets } from '@/features/widgets/sync';
import type { UserLocation } from '@/state/settings-types';

const mockStored: { prayer?: string; azkar?: string } = {};
jest.mock('../../modules/werd-widgets', () => ({
  WerdWidgets: {
    setSnapshot: (json: string) => (mockStored.prayer = json),
    setAzkarSnapshot: (json: string) => (mockStored.azkar = json),
  },
}));

const CAIRO: UserLocation = {
  latitude: 30.0444,
  longitude: 31.2357,
  timeZone: 'Africa/Cairo',
  cityId: null,
  countryCode: 'EG',
  displayName: 'Cairo, Egypt',
  displayNameAr: null,
  source: 'manual',
};
const INPUT = {
  location: CAIRO,
  calculation: {
    methodId: 'Egyptian',
    asrMethod: 'standard',
    highLatitudeRule: 'recommended',
    adjustmentsMinutes: {},
  },
  language: 'ar',
  theme: 'system',
  color: 'teal',
  widgetTransparency: 40,
  hour24: true,
  now: new Date('2026-12-12T10:00:00Z'),
} as const;

type Json = Record<string, unknown>;

const KOTLIN = readFileSync(
  join(
    process.cwd(),
    'modules/werd-widgets/android/src/main/java/com/sbladvisory/werd/widgets/SnapshotStore.kt',
  ),
  'utf8',
);

/** The body of a function in SnapshotStore.kt, up to the next one. */
function body(name: string): string {
  const start = KOTLIN.search(new RegExp(`fun ${name}\\(`));
  if (start < 0) throw new Error(`${name} is not in SnapshotStore.kt`);
  const rest = KOTLIN.slice(start);
  const end = rest.search(/\n {2}\S.*fun |\n {2}\/\*\*/);
  return end < 0 ? rest : rest.slice(0, end);
}

/** What the function reads from the JSON object it calls `variable`: each key and how. */
function reads(name: string, variable: string): [key: string, getter: string][] {
  const pattern = new RegExp(`\\b${variable}\\.(get|opt|isNull)(\\w*)\\("(\\w+)"`, 'g');
  return [...body(name).matchAll(pattern)].map((m) => [m[3]!, `${m[1]}${m[2]}`]);
}

const TYPES: Record<string, (value: unknown) => boolean> = {
  String: (v) => typeof v === 'string',
  Boolean: (v) => typeof v === 'boolean',
  Int: (v) => Number.isInteger(v) && Math.abs(v as number) < 2 ** 31,
  Long: (v) => Number.isSafeInteger(v),
  JSONArray: (v) => Array.isArray(v),
  JSONObject: (v) => typeof v === 'object' && v !== null && !Array.isArray(v),
};

function expectReadable(objects: unknown[], name: string, variable: string, count: number) {
  const keys = reads(name, variable);
  // The pattern still finds what the function reads.
  expect(new Set(keys.map(([key]) => key)).size).toBe(count);
  expect(objects.length).toBeGreaterThan(0);
  const nullable = keys.filter(([, getter]) => getter === 'isNull').map(([key]) => key);
  for (const object of objects as Json[]) {
    for (const [key, getter] of keys) {
      const type = getter.replace(/^(get|opt|isNull)/, '');
      const value = object[key];
      const fits = type === '' || (value === null && nullable.includes(key)) || TYPES[type]!(value);
      expect({ key, there: key in object, fits }).toEqual({ key, there: true, fits: true });
    }
  }
}

function expectAppearance(root: Json) {
  const look = root.appearance as Json;
  expectReadable([look], 'parseAppearance', 'look', 3);
  const tones = [...body('parseTones').matchAll(/color\("(\w+)"/g)].map((m) => m[1]!);
  expect(tones).toHaveLength(11);
  for (const mode of ['light', 'dark']) {
    for (const tone of tones) {
      expect((look[mode] as Json)[tone]).toMatch(/^#[0-9A-F]{6}$/i);
    }
  }
}

describe('what SnapshotStore.kt reads', () => {
  it('is in the snapshot of the prayer widgets', async () => {
    await syncWidgets({ ...INPUT, hijriAdjustment: 0, widgetDate: 'both', widgetSunrise: true });
    const root = JSON.parse(mockStored.prayer!) as Json;
    expect(root.version).toBe(Number(/const val VERSION = (\d+)/.exec(KOTLIN)?.[1]));
    expectReadable([root], 'parse', 'root', 8);
    expectReadable([root.labels], 'parse', 'l', 9);
    const days = root.days as Json[];
    expectReadable(days, 'parse', 'd', 5);
    expectReadable(
      days.flatMap((day) => day.times as Json[]),
      'parse',
      't',
      4,
    );
    expectAppearance(root);
  });

  it('is in the snapshot of the azkar widgets', async () => {
    const progress = Object.fromEntries(
      ['waking', 'morning-evening', 'after-prayer', 'sleep', 'my-werd', 'favorites'].map((id) => [
        id,
        { total: 3, rounds: [{ from: 0, until: 1, done: 1 }] },
      ]),
    );
    await syncAzkarWidgets({ ...INPUT, progress: progress as never });
    const root = JSON.parse(mockStored.azkar!) as Json;
    expect(root.version).toBe(Number(/const val AZKAR_VERSION = (\d+)/.exec(KOTLIN)?.[1]));
    expectReadable([root], 'parseAzkar', 'root', 7);
    expectReadable([root.labels], 'parseAzkar', 'l', 4);
    const lists = root.lists as Json[];
    expectReadable(lists, 'parseAzkar', 'list', 3);
    expectReadable(
      lists.flatMap((list) => list.rounds as Json[]),
      'parseRounds',
      'round',
      3,
    );
    expectReadable(root.segments as Json[], 'parseAzkar', 's', 3);
    expectAppearance(root);
  });
});
