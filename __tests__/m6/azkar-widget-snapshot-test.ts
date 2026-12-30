import { widgetAppearance } from '@/features/widgets/domain/appearance';
import { suggestList } from '@/features/azkar/domain/suggestion';
import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';
import { addDays, calendarDateIn, instantAt } from '@/features/prayer/domain/zoned-date';
import {
  AZKAR_SNAPSHOT_VERSION,
  AZKAR_WIDGET_DAYS,
  buildAzkarSnapshot,
  type AzkarWidgetList,
  type AzkarWidgetSnapshot,
} from '@/features/widgets/domain/azkar-snapshot';
import type { CalculationSettings, UserLocation } from '@/state/settings-types';

const CALCULATION: CalculationSettings = {
  methodId: 'Egyptian',
  asrMethod: 'standard',
  highLatitudeRule: 'recommended',
  adjustmentsMinutes: {},
};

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

/** Far north: in June Fajr comes before 01:30, so the waking window starts the day before. */
const TROMSO: UserLocation = {
  ...CAIRO,
  latitude: 69.6496,
  longitude: 18.956,
  timeZone: 'Europe/Oslo',
  countryCode: 'NO',
  displayName: 'Tromso, Norway',
};

const LISTS: AzkarWidgetList[] = [
  { id: 'waking', name: 'Waking', done: 1, total: 3 },
  { id: 'morning-evening', name: 'Morning and evening', done: 4, total: 20 },
  { id: 'after-prayer', name: 'After prayer', done: 0, total: 10 },
  { id: 'sleep', name: 'Sleep', done: 0, total: 8 },
];

const NOW = new Date('2026-12-12T10:00:00Z');

function build(location: UserLocation | null = CAIRO, timeZone = 'Africa/Cairo', now = NOW) {
  return buildAzkarSnapshot({
    provider: adhanProvider,
    location,
    timeZone,
    calculation: CALCULATION,
    language: 'ar',
    theme: 'dark',
    appearance: widgetAppearance('plum', 15),
    labels: {
      choose: 'Your azkar',
      allDone: 'All done',
      progress: '{done} of {total} done',
      listsDone: '{done} of {total} lists done',
    },
    titles: {
      waking: 'title:waking',
      morning: 'title:morning',
      evening: 'title:evening',
      afterPrayer: 'title:afterPrayer',
      sleep: 'title:sleep',
    },
    lists: LISTS,
    now,
  });
}

/** What the widget does: the last segment that has started, if the segments still cover the time. */
function pick(snapshot: AzkarWidgetSnapshot, at: number) {
  if (at >= snapshot.segmentsUntil) return undefined;
  return snapshot.segments.filter((s) => s.from <= at).at(-1);
}

/** What the home card does at the same moment. */
function expected(location: UserLocation, at: Date) {
  const today = calendarDateIn(at, location.timeZone);
  return suggestList(
    at,
    adhanProvider.daily(location, today, CALCULATION),
    adhanProvider.daily(location, addDays(today, 1), CALCULATION),
  );
}

describe('azkar widget snapshot', () => {
  it.each([
    ['Cairo in December', CAIRO, NOW],
    ['Tromso in June', TROMSO, new Date('2026-06-14T10:00:00Z')],
  ])(
    'gives the same suggestion as the home card at every moment of the coming days: %s',
    (_, location, now) => {
      const snapshot = build(location, location.timeZone, now);
      const step = 7 * 60_000;
      let checked = 0;
      for (let at = now.getTime(); at < snapshot.segmentsUntil; at += step) {
        const segment = pick(snapshot, at);
        const want = expected(location, new Date(at));
        expect({ at: new Date(at).toISOString(), list: segment?.list ?? null }).toEqual({
          at: new Date(at).toISOString(),
          list: want?.list ?? null,
        });
        expect(segment?.title ?? null).toBe(want ? `title:${want.moment}` : null);
        checked++;
      }
      // From noon today to the end of the last day, every seven minutes.
      expect(checked).toBeGreaterThan((AZKAR_WIDGET_DAYS - 1) * 24 * 8);
    },
  );

  it('covers the whole of today, and a month without opening the app', () => {
    expect(AZKAR_WIDGET_DAYS).toBeGreaterThanOrEqual(30);
    const snapshot = build();
    const today = calendarDateIn(NOW, CAIRO.timeZone);
    expect(snapshot.segments[0]!.from).toBeLessThanOrEqual(
      instantAt(today, 0, CAIRO.timeZone).getTime(),
    );
    expect(snapshot.segmentsUntil).toBe(
      instantAt(addDays(today, AZKAR_WIDGET_DAYS), 0, CAIRO.timeZone).getTime(),
    );
  });

  it('keeps segments in order and merges repeats', () => {
    const { segments } = build();
    for (let i = 1; i < segments.length; i++) {
      expect(segments[i]!.from).toBeGreaterThan(segments[i - 1]!.from);
      expect(`${segments[i]!.list}|${segments[i]!.title}`).not.toBe(
        `${segments[i - 1]!.list}|${segments[i - 1]!.title}`,
      );
    }
  });

  it('dates the counts to today at the location', () => {
    const snapshot = build();
    const today = calendarDateIn(NOW, CAIRO.timeZone);
    expect(snapshot.dayStart).toBe(instantAt(today, 0, CAIRO.timeZone).getTime());
    expect(snapshot.dayEnd).toBe(instantAt(addDays(today, 1), 0, CAIRO.timeZone).getTime());
    expect(snapshot.lists).toEqual(LISTS);
    expect(snapshot.version).toBe(AZKAR_SNAPSHOT_VERSION);
    expect(snapshot.rtl).toBe(true);
    expect(snapshot.theme).toBe('dark');
    expect(snapshot.appearance).toEqual(widgetAppearance('plum', 15));
  });

  it('suggests nothing without a location, but still dates the counts', () => {
    const snapshot = build(null, 'Asia/Tokyo');
    expect(snapshot.segments).toEqual([]);
    expect(pick(snapshot, NOW.getTime())).toBeUndefined();
    const today = calendarDateIn(NOW, 'Asia/Tokyo');
    expect(snapshot.dayStart).toBe(instantAt(today, 0, 'Asia/Tokyo').getTime());
    expect(snapshot.lists).toHaveLength(4);
  });
});
