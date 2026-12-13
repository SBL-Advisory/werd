/**
 * @jest-environment node
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  adhanProvider,
  MAX_ADJUSTMENT_MINUTES,
  PRAYER_NAMES,
} from '@/features/prayer/domain/prayer-calculation';
import { prayerDay, secondsUntil } from '@/features/prayer/domain/schedule';
import { zonedParts, type CalendarDate } from '@/features/prayer/domain/zoned-date';
import type { CalculationMethodId, HighLatitudeRule } from '@/features/prayer/domain/methods';
import type { CalculationSettings, PrayerName, UserLocation } from '@/state/settings-types';

const FIXTURES = join(__dirname, '..', 'fixtures', 'adhan-times');

type Fixture = {
  params: {
    latitude: number;
    longitude: number;
    timezone: string;
    method: CalculationMethodId;
    madhab: 'Shafi' | 'Hanafi';
    highLatitudeRule: HighLatitudeRule;
  };
  variance?: number;
  times: ({ date: string } & Record<Exclude<PrayerName, never>, string>)[];
};

const ORIGINAL_TZ = process.env.TZ;
afterEach(() => {
  process.env.TZ = ORIGINAL_TZ;
});

function settings(overrides: Partial<CalculationSettings> = {}): CalculationSettings {
  return {
    methodId: 'MuslimWorldLeague',
    asrMethod: 'standard',
    highLatitudeRule: 'recommended',
    adjustmentsMinutes: {},
    ...overrides,
  };
}

function place(latitude: number, longitude: number, timeZone: string): UserLocation {
  return {
    latitude,
    longitude,
    timeZone,
    cityId: null,
    countryCode: null,
    displayName: 'test',
    displayNameAr: null,
    source: 'manual',
  };
}

function date(text: string): CalendarDate {
  const [year, month, day] = text.split('-').map(Number) as [number, number, number];
  return { year, month, day };
}

/** "5:38 AM" -> minutes after midnight. */
function clockMinutes(text: string): number {
  const match = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(text.trim());
  if (!match) throw new Error(`Unreadable time ${text}`);
  const hour = (Number(match[1]) % 12) + (match[3] === 'PM' ? 12 : 0);
  return hour * 60 + Number(match[2]);
}

function localMinutes(time: Date, timeZone: string): number {
  const p = zonedParts(time, timeZone);
  return p.hour * 60 + p.minute;
}

function timeOf(
  schedule: { times: { prayer: PrayerName; time: Date | null }[] },
  prayer: PrayerName,
) {
  const time = schedule.times.find((t) => t.prayer === prayer)?.time;
  if (!time) throw new Error(`No ${prayer}`);
  return time;
}

describe('published timetables', () => {
  const files = readdirSync(FIXTURES).filter((f) => f.endsWith('.json'));

  it('are all present', () => {
    expect(files).toHaveLength(7);
  });

  // The phone's own time zone must not change the result.
  for (const deviceZone of ['UTC', 'Pacific/Kiritimati', 'America/Los_Angeles']) {
    for (const file of files) {
      it(`match ${file} with the phone set to ${deviceZone}`, () => {
        process.env.TZ = deviceZone;
        const fixture = JSON.parse(readFileSync(join(FIXTURES, file), 'utf8')) as Fixture;
        const { params } = fixture;
        const variance = fixture.variance ?? 0;
        const calc = settings({
          methodId: params.method,
          asrMethod: params.madhab === 'Hanafi' ? 'hanafi' : 'standard',
          highLatitudeRule: params.highLatitudeRule,
        });
        for (const row of fixture.times) {
          const schedule = adhanProvider.daily(
            { ...params, timeZone: params.timezone },
            date(row.date),
            calc,
          );
          for (const prayer of PRAYER_NAMES) {
            const got = localMinutes(timeOf(schedule, prayer), params.timezone);
            const want = clockMinutes(row[prayer]);
            const diff = Math.abs(got - want);
            if (diff > variance) {
              throw new Error(`${file} ${row.date} ${prayer}: got ${got}, want ${want}`);
            }
          }
        }
      });
    }
  }
});

describe('the next prayer', () => {
  const london = place(51.5074, -0.1278, 'Europe/London');
  const summer = settings({ highLatitudeRule: 'MiddleOfTheNight' });

  it('is the previous day Isha when Isha falls after midnight', () => {
    const june21 = adhanProvider.daily(london, date('2026-06-21'), summer);
    const isha = timeOf(june21, 'isha');
    // Isha by the middle-of-the-night rule lands after midnight in a London summer.
    expect(zonedParts(isha, 'Europe/London').day).toBe(22);
    const now = new Date(isha.getTime() - 20 * 60_000);
    const day = prayerDay(adhanProvider, london, summer, now);
    expect(day.date).toEqual(date('2026-06-22'));
    expect(day.next).toEqual({ prayer: 'isha', time: isha });
  });

  it("is tomorrow's Fajr after Isha", () => {
    const makkah = place(21.4225, 39.8262, 'Asia/Riyadh');
    const calc = settings({ methodId: 'UmmAlQura' });
    const today = adhanProvider.daily(makkah, date('2026-03-08'), calc);
    const tomorrow = adhanProvider.daily(makkah, date('2026-03-09'), calc);
    const now = new Date(timeOf(today, 'isha').getTime() + 60_000);
    expect(prayerDay(adhanProvider, makkah, calc, now).next).toEqual({
      prayer: 'fajr',
      time: timeOf(tomorrow, 'fajr'),
    });
  });

  it('is never sunrise', () => {
    const makkah = place(21.4225, 39.8262, 'Asia/Riyadh');
    const today = adhanProvider.daily(makkah, date('2026-03-08'), settings());
    const now = new Date(timeOf(today, 'fajr').getTime() + 60_000);
    expect(prayerDay(adhanProvider, makkah, settings(), now).next?.prayer).toBe('dhuhr');
  });

  it('uses the location date, not the phone date', () => {
    process.env.TZ = 'America/Los_Angeles';
    const makkah = place(21.4225, 39.8262, 'Asia/Riyadh');
    // 22:00 on 8 March in Los Angeles is already 9 March in Makkah.
    const now = new Date('2026-03-09T06:00:00Z');
    expect(prayerDay(adhanProvider, makkah, settings(), now).date).toEqual(date('2026-03-09'));
  });

  it('counts down in whole seconds and never below zero', () => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    expect(secondsUntil(new Date('2026-01-01T00:00:01.200Z'), now)).toBe(2);
    expect(secondsUntil(new Date('2025-12-31T23:59:00Z'), now)).toBe(0);
  });
});

describe('daylight saving', () => {
  const newYork = place(40.7128, -74.006, 'America/New_York');

  it.each([
    ['2026-03-07', '2026-03-08', 1],
    ['2026-10-31', '2026-11-01', -1],
  ])('moves the clock reading by an hour from %s to %s', (before, after, shift) => {
    const a = timeOf(adhanProvider.daily(newYork, date(before), settings()), 'dhuhr');
    const b = timeOf(adhanProvider.daily(newYork, date(after), settings()), 'dhuhr');
    // The instants stay about a day apart...
    expect(Math.abs(b.getTime() - a.getTime() - 86_400_000)).toBeLessThan(2 * 60_000);
    // ...while the clock reading jumps with the change.
    const hourA = zonedParts(a, 'America/New_York').hour;
    const hourB = zonedParts(b, 'America/New_York').hour;
    expect(hourB - hourA).toBe(shift);
  });
});

describe('zones far from solar time', () => {
  // Samoa and Tonga keep UTC+13 at about 172 W, nearly a day ahead of the sun.
  it.each([
    ['Apia', -13.8333, -171.7667, 'Pacific/Apia'],
    ['Nuku alofa', -21.1394, -175.2018, 'Pacific/Tongatapu'],
    ['Kiritimati', 1.87, -157.43, 'Pacific/Kiritimati'],
  ])('give %s the times of the requested local day', (_, latitude, longitude, zone) => {
    for (const deviceZone of ['UTC', zone, 'America/Los_Angeles']) {
      process.env.TZ = deviceZone;
      const schedule = adhanProvider.daily(
        place(latitude, longitude, zone),
        date('2026-12-12'),
        settings(),
      );
      for (const { prayer, time } of schedule.times) {
        if (!time) throw new Error(`No ${prayer}`);
        expect([prayer, zonedParts(time, zone).day]).toEqual([prayer, 12]);
      }
    }
  });

  it('highlight the next prayer in that day', () => {
    const apia = place(-13.8333, -171.7667, 'Pacific/Apia');
    const today = adhanProvider.daily(apia, date('2026-12-12'), settings());
    const now = new Date(timeOf(today, 'asr').getTime() - 60_000);
    const day = prayerDay(adhanProvider, apia, settings(), now);
    expect(day.date).toEqual(date('2026-12-12'));
    expect(day.next).toEqual({ prayer: 'asr', time: timeOf(today, 'asr') });
  });
});

describe('high latitudes', () => {
  const tromso = place(69.6496, 18.956, 'Europe/Oslo');

  it.each(['2026-06-21', '2026-12-21'])('gives every time in Tromso on %s', (day) => {
    const schedule = adhanProvider.daily(tromso, date(day), settings());
    for (const { prayer, time } of schedule.times) {
      expect([prayer, time instanceof Date && Number.isFinite(time.getTime())]).toEqual([
        prayer,
        true,
      ]);
    }
  });

  it('applies the chosen rule to Fajr and Isha', () => {
    const oslo = place(59.9139, 10.7522, 'Europe/Oslo');
    const middle = adhanProvider.daily(
      oslo,
      date('2026-06-21'),
      settings({ highLatitudeRule: 'MiddleOfTheNight' }),
    );
    const seventh = adhanProvider.daily(
      oslo,
      date('2026-06-21'),
      settings({ highLatitudeRule: 'SeventhOfTheNight' }),
    );
    expect(timeOf(middle, 'isha').getTime()).not.toBe(timeOf(seventh, 'isha').getTime());
    expect(timeOf(middle, 'dhuhr').getTime()).toBe(timeOf(seventh, 'dhuhr').getTime());
  });
});

describe('adjustments', () => {
  const makkah = place(21.4225, 39.8262, 'Asia/Riyadh');

  it('move a single prayer by whole minutes', () => {
    const base = adhanProvider.daily(makkah, date('2026-03-08'), settings());
    const moved = adhanProvider.daily(
      makkah,
      date('2026-03-08'),
      settings({ adjustmentsMinutes: { fajr: 3, isha: -2 } }),
    );
    expect(timeOf(moved, 'fajr').getTime() - timeOf(base, 'fajr').getTime()).toBe(3 * 60_000);
    expect(timeOf(moved, 'isha').getTime() - timeOf(base, 'isha').getTime()).toBe(-2 * 60_000);
    expect(timeOf(moved, 'dhuhr').getTime()).toBe(timeOf(base, 'dhuhr').getTime());
  });

  it('are limited to the allowed range', () => {
    const base = adhanProvider.daily(makkah, date('2026-03-08'), settings());
    const moved = adhanProvider.daily(
      makkah,
      date('2026-03-08'),
      settings({ adjustmentsMinutes: { asr: 500 } }),
    );
    expect(timeOf(moved, 'asr').getTime() - timeOf(base, 'asr').getTime()).toBe(
      MAX_ADJUSTMENT_MINUTES * 60_000,
    );
  });
});
