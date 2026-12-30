import { HORIZON_DAYS } from '@/features/notifications/domain/plan';
import { adhanProvider, PRAYER_NAMES } from '@/features/prayer/domain/prayer-calculation';
import { widgetAppearance } from '@/features/widgets/domain/appearance';
import {
  buildWidgetSnapshot,
  WIDGET_DAYS,
  WIDGET_SNAPSHOT_VERSION,
  type WidgetLabels,
} from '@/features/widgets/domain/snapshot';
import type { CalculationSettings, PrayerName, UserLocation } from '@/state/settings-types';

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

const LABELS: WidgetLabels = {
  next: 'Next prayer',
  until: 'in {d}',
  since: 'began {d} ago',
  lessThanMinute: 'less than a minute',
  hourUnit: 'h',
  minuteUnit: 'min',
  passed: 'Passed',
  now: 'Now',
  stale: 'Open Werd',
};

const NAMES = Object.fromEntries(PRAYER_NAMES.map((p) => [p, p.toUpperCase()])) as Record<
  PrayerName,
  string
>;

function build(
  language: 'ar' | 'en',
  now = new Date('2026-12-12T10:00:00Z'),
  showSunrise = true,
  hour24 = false,
) {
  return buildWidgetSnapshot({
    provider: adhanProvider,
    location: CAIRO,
    calculation: CALCULATION,
    hijriAdjustment: 0,
    language,
    hour24,
    theme: 'system',
    place: 'Cairo',
    dateDisplay: 'hijri',
    showSunrise,
    appearance: widgetAppearance('teal', 40),
    names: NAMES,
    labels: LABELS,
    now,
  });
}

describe('widget snapshot', () => {
  it('holds yesterday and the days the alerts are planned for, each from local midnight', () => {
    const snapshot = build('en');
    expect(snapshot.version).toBe(WIDGET_SNAPSHOT_VERSION);
    expect(WIDGET_DAYS).toBe(HORIZON_DAYS);
    expect(snapshot.days).toHaveLength(WIDGET_DAYS + 1);
    expect(snapshot.days[0]?.date).toBe('2026-12-11');
    expect(snapshot.days[1]?.date).toBe('2026-12-12');
    // Cairo is UTC+2 in December: midnight is 22:00 UTC the day before.
    expect(new Date(snapshot.days[1]!.startsAt).toISOString()).toBe('2026-12-11T22:00:00.000Z');
    for (const [i, day] of snapshot.days.entries()) {
      if (i > 0) expect(day.startsAt).toBeGreaterThan(snapshot.days[i - 1]!.startsAt);
    }
  });

  it('gives each day its six times in order, with the app names and times', () => {
    const day = build('en').days[1]!;
    expect(day.times.map((t) => t.prayer)).toEqual([...PRAYER_NAMES]);
    expect(day.times.map((t) => t.name)).toEqual(PRAYER_NAMES.map((p) => p.toUpperCase()));
    const ats = day.times.map((t) => t.at);
    expect([...ats].sort((a, b) => a - b)).toEqual(ats);
    for (const t of day.times) {
      expect(t.at).toBeGreaterThanOrEqual(day.startsAt);
      expect(t.time).toMatch(/^\d{1,2}:\d{2}\s?(AM|PM)$/);
    }
  });

  it.each(['ar', 'en'] as const)('writes times on the 24-hour clock in %s', (language) => {
    for (const { at, time } of build(language, undefined, true, true).days[1]!.times) {
      // Cairo is UTC+2 in December.
      expect(time).toBe(new Date(at + 2 * 3_600_000).toISOString().slice(11, 16));
    }
  });

  it('says whether to show sunrise, and holds its time either way', () => {
    for (const show of [true, false]) {
      const snapshot = build('en', undefined, show);
      expect(snapshot.showSunrise).toBe(show);
      expect(snapshot.days[1]!.times.map((t) => t.prayer)).toContain('sunrise');
    }
  });

  it('uses 0-9 digits in Arabic and marks the layout right to left', () => {
    const snapshot = build('ar');
    expect(snapshot.rtl).toBe(true);
    const day = snapshot.days[1]!;
    const text = [
      day.gregorian,
      day.gregorianShort,
      day.hijri ?? '',
      ...day.times.map((t) => t.time),
    ].join(' ');
    expect(text).not.toMatch(/[٠-٩۰-۹]/);
    expect(text).toMatch(/[0-9]/);
    expect(build('en').rtl).toBe(false);
  });

  it('carries the date setting and both forms of the Gregorian date', () => {
    const snapshot = build('en');
    expect(snapshot.dateDisplay).toBe('hijri');
    expect(snapshot.appearance).toEqual(widgetAppearance('teal', 40));
    const day = snapshot.days[1]!;
    expect(day.gregorian).toBe('Saturday, December 12, 2026');
    expect(day.gregorianShort).toBe('Dec 12, 2026');
    expect(day.hijri).toMatch(/1448 AH$/);
  });

  it('starts from the local date, not the UTC one', () => {
    // 23:30 UTC on the 12th is 01:30 on the 13th in Cairo.
    const snapshot = build('en', new Date('2026-12-12T23:30:00Z'));
    expect(snapshot.days[1]?.date).toBe('2026-12-13');
  });
});
