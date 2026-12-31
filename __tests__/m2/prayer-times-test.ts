/**
 * @jest-environment node
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { CalculationMethod } from 'adhan';

import {
  adhanProvider,
  MAX_ADJUSTMENT_MINUTES,
  PRAYER_NAMES,
} from '@/features/prayer/domain/prayer-calculation';
import { prayerDay, secondsUntil } from '@/features/prayer/domain/schedule';
import { addDays, zonedParts, type CalendarDate } from '@/features/prayer/domain/zoned-date';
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
    expect(files).toHaveLength(8);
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

describe('methods without a published timetable here', () => {
  // The angles each authority uses, so that an adhan update cannot move them unseen.
  it.each([
    ['MuslimWorldLeague', 18, 17],
    ['Egyptian', 19.5, 17.5],
    ['Karachi', 18, 18],
    ['NorthAmerica', 15, 15],
  ] as const)('%s keeps its Fajr and Isha angles', (method, fajrAngle, ishaAngle) => {
    expect(CalculationMethod[method]()).toMatchObject({ fajrAngle, ishaAngle, ishaInterval: 0 });
  });
});

describe('Isha in Ramadan', () => {
  const makkah = place(21.4225, 39.8262, 'Asia/Riyadh');
  const minutesToIsha = (day: string, calc: CalculationSettings) => {
    const schedule = adhanProvider.daily(makkah, date(day), calc);
    return (timeOf(schedule, 'isha').getTime() - timeOf(schedule, 'maghrib').getTime()) / 60_000;
  };

  // Ramadan 1448 is 8 February to 8 March 2027 in the Umm al-Qura calendar.
  it.each([
    ['2027-02-07', 90],
    ['2027-02-08', 120],
    ['2027-02-21', 120],
    ['2027-03-08', 120],
    ['2027-03-09', 90],
  ])('is by the Umm al-Qura timetable on %s: %i minutes after Maghrib', (day, minutes) => {
    for (const deviceZone of ['UTC', 'Pacific/Kiritimati', 'America/Los_Angeles']) {
      process.env.TZ = deviceZone;
      expect(minutesToIsha(day, settings({ methodId: 'UmmAlQura' }))).toBe(minutes);
    }
  });

  it('is 7:51 PM in Riyadh on 21 February 2027', () => {
    const riyadh = place(24.7136, 46.6753, 'Asia/Riyadh');
    const calc = settings({ methodId: 'UmmAlQura' });
    const isha = timeOf(adhanProvider.daily(riyadh, date('2027-02-21'), calc), 'isha');
    expect(localMinutes(isha, 'Asia/Riyadh')).toBe(clockMinutes('7:51 PM'));
  });

  it('is not changed for the other methods', () => {
    expect(minutesToIsha('2027-02-21', settings({ methodId: 'Qatar' }))).toBe(90);
  });

  it('still takes the user minutes', () => {
    const calc = settings({ methodId: 'UmmAlQura', adjustmentsMinutes: { isha: -30 } });
    expect(minutesToIsha('2027-02-21', calc)).toBe(90);
  });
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

  it('gives times on whole minutes', () => {
    const london = place(51.5074, -0.1278, 'Europe/London');
    const schedule = adhanProvider.daily(london, date('2026-06-21'), settings());
    for (const { prayer, time } of schedule.times) {
      expect([prayer, time && time.getTime() % 60_000]).toEqual([prayer, 0]);
    }
    // So a prayer is no longer "next" once the clock shows its minute.
    for (const prayer of ['fajr', 'isha'] as const) {
      const tick = new Date(Math.floor(timeOf(schedule, prayer).getTime() / 60_000) * 60_000);
      const day = prayerDay(adhanProvider, london, settings(), tick);
      expect(day.previous?.prayer).toBe(prayer);
      expect(day.next?.prayer).not.toBe(prayer);
    }
  });

  it('recommends the same rule in the far south as in the far north', () => {
    const ushuaia = place(-54.8, -68.3, 'America/Argentina/Ushuaia');
    const times = (calc: CalculationSettings) =>
      adhanProvider.daily(ushuaia, date('2026-12-30'), calc).times;
    expect(times(settings())).toEqual(times(settings({ highLatitudeRule: 'SeventhOfTheNight' })));
    // Isha and the Fajr after it leave a night between them.
    const isha = timeOf(adhanProvider.daily(ushuaia, date('2026-12-29'), settings()), 'isha');
    const fajr = timeOf(adhanProvider.daily(ushuaia, date('2026-12-30'), settings()), 'fajr');
    expect(fajr.getTime() - isha.getTime()).toBeGreaterThan(3 * 3_600_000);
  });

  it('keeps the middle of the night as the recommended rule nearer the equator', () => {
    const wellington = place(-41.29, 174.78, 'Pacific/Auckland');
    const times = (calc: CalculationSettings) =>
      adhanProvider.daily(wellington, date('2026-12-30'), calc).times;
    expect(times(settings())).toEqual(times(settings({ highLatitudeRule: 'MiddleOfTheNight' })));
  });
});

describe('Asr where the sun stays low', () => {
  const tromso = place(69.6496, 18.956, 'Europe/Oslo');
  const murmansk = place(68.9792, 33.0925, 'Europe/Moscow');
  const reykjavik = place(64.1355, -21.8954, 'Atlantic/Reykjavik');

  const vernadsky = place(-65.25, -64.26, 'UTC');

  // Worked out apart from the app: the sun's altitude from the PyEphem library or by
  // Meeus' formulas, and the time it falls to the altitude of Asr's shadow.
  it.each([
    ['Tromso', tromso, '2027-01-25', '12:10 PM', '12:16 PM'],
    ['Tromso', tromso, '2027-02-10', '12:55 PM', '1:14 PM'],
    ['Tromso', tromso, '2027-04-10', '4:24 PM', '5:24 PM'],
    ['Tromso', tromso, '2027-11-15', '11:46 AM', '11:53 AM'],
    ['Murmansk', murmansk, '2027-01-20', '1:08 PM', '1:11 PM'],
    ['Reykjavik', reykjavik, '2027-01-12', '2:12 PM', '2:26 PM'],
    ['the far south', vernadsky, '2027-06-05', '4:35 PM', '4:42 PM'],
    ['the far south', vernadsky, '2027-07-10', '4:45 PM', '4:54 PM'],
  ])('is right in %s', (_, where, day, standard, hanafi) => {
    for (const [asrMethod, want] of [
      ['standard', standard],
      ['hanafi', hanafi],
    ] as const) {
      const asr = timeOf(adhanProvider.daily(where, date(day), settings({ asrMethod })), 'asr');
      const got = localMinutes(asr, where.timeZone);
      expect([day, Math.abs(got - clockMinutes(want)) <= 1]).toEqual([day, true]);
    }
  });

  // Moonsighting Committee adds 5 minutes to Dhuhr, which leaves Asr the least room.
  it.each([
    ['Tromso', 'MuslimWorldLeague', tromso],
    ['Tromso', 'MoonsightingCommittee', tromso],
    ['Murmansk', 'MuslimWorldLeague', murmansk],
    ['Murmansk', 'MoonsightingCommittee', murmansk],
  ] as const)('comes between Dhuhr and Maghrib on every day in %s (%s)', (_, methodId, where) => {
    for (const asrMethod of ['standard', 'hanafi'] as const) {
      const wrong: string[] = [];
      let previous: number | null = null;
      for (let i = 0; i < 365; i++) {
        const day = addDays({ year: 2026, month: 7, day: 1 }, i);
        const schedule = adhanProvider.daily(where, day, settings({ methodId, asrMethod }));
        const [dhuhr, asr, maghrib] = (['dhuhr', 'asr', 'maghrib'] as const).map(
          (prayer) => timeOf(schedule, prayer).getTime() / 60_000,
        ) as [number, number, number];
        // It also moves little from day to day against Dhuhr, polar night included.
        const jumped = previous !== null && Math.abs(asr - dhuhr - previous) > 10;
        if (!(dhuhr < asr && asr < maghrib) || jumped) wrong.push(JSON.stringify(day));
        previous = asr - dhuhr;
      }
      expect(wrong).toEqual([]);
    }
  });

  it('is rounded up where the method rounds up', () => {
    // Singapore rounds up, Kuwait to the nearest minute; neither moves Asr.
    const later = new Set<number>();
    for (let i = 0; i < 30; i++) {
      const day = addDays({ year: 2027, month: 2, day: 1 }, i);
      const [up, nearest] = (['Singapore', 'Kuwait'] as const).map((methodId) =>
        timeOf(adhanProvider.daily(reykjavik, day, settings({ methodId })), 'asr').getTime(),
      ) as [number, number];
      later.add((up - nearest) / 60_000);
    }
    expect([...later].sort()).toEqual([0, 1]);
  });

  it('takes the user minutes', () => {
    const base = adhanProvider.daily(tromso, date('2026-12-01'), settings());
    const moved = adhanProvider.daily(
      tromso,
      date('2026-12-01'),
      settings({ adjustmentsMinutes: { dhuhr: 30, asr: 2 } }),
    );
    expect(timeOf(moved, 'asr').getTime() - timeOf(base, 'asr').getTime()).toBe(2 * 60_000);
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

describe('nights the sun only just reaches the angle of Isha or Fajr', () => {
  const goslar = place(51.9042, 10.4277, 'Europe/Berlin');
  const bearsden = place(55.9154, -4.3338, 'Europe/London');
  const oslo = place(59.9139, 10.7522, 'Europe/Oslo');
  const ushuaia = place(-54.8, -68.3, 'America/Argentina/Ushuaia');

  // By the recommended rule: sunset and a seventh of the night.
  it.each([
    ['Goslar', 'MuslimWorldLeague', '2027-07-18', '10:36 PM', goslar],
    ['Bearsden', 'MuslimWorldLeague', '2027-08-05', '10:27 PM', bearsden],
    ['Oslo', 'Kuwait', '2027-08-20', '10:12 PM', oslo],
    ['Oslo', 'Egyptian', '2027-08-20', '10:12 PM', oslo],
  ] as const)('Isha in %s by %s on %s is at %s', (_, methodId, day, want, where) => {
    const isha = timeOf(adhanProvider.daily(where, date(day), settings({ methodId })), 'isha');
    expect(localMinutes(isha, where.timeZone)).toBe(clockMinutes(want));
  });

  it('Isha and Fajr are at the angle itself where the rule allows it', () => {
    // From Meeus' formulas: the sun is 18 degrees down at 12:44 AM in London on
    // the night of 21 July 2026, and at 1:57 AM in Ushuaia on 1 February 2027.
    const calc = settings({ methodId: 'Karachi', highLatitudeRule: 'MiddleOfTheNight' });
    const london = place(51.5074, -0.1278, 'Europe/London');
    const isha = timeOf(adhanProvider.daily(london, date('2026-07-21'), calc), 'isha');
    expect(localMinutes(isha, london.timeZone)).toBe(clockMinutes('12:44 AM'));
    const fajr = timeOf(adhanProvider.daily(ushuaia, date('2027-02-01'), calc), 'fajr');
    expect(localMinutes(fajr, ushuaia.timeZone)).toBe(clockMinutes('1:57 AM'));
  });

  const cities = [
    ['Goslar', goslar],
    ['Bearsden', bearsden],
    ['Oslo', oslo],
    ['Paris', place(48.8534, 2.3488, 'Europe/Paris')],
    ['Berlin', place(52.52, 13.405, 'Europe/Berlin')],
    ['Reykjavik', place(64.1355, -21.8954, 'Atlantic/Reykjavik')],
    ['Ushuaia', ushuaia],
    ['Punta Arenas', place(-53.1638, -70.9171, 'America/Punta_Arenas')],
  ] as const;

  it.each(cities)('Isha and Fajr move by minutes from day to day in %s', (_, where) => {
    const jumps: string[] = [];
    for (const methodId of ['MuslimWorldLeague', 'Egyptian', 'Singapore', 'Tehran'] as const) {
      const previous = new Map<PrayerName, number>();
      for (let i = 0; i < 366; i++) {
        const day = addDays({ year: 2027, month: 1, day: 1 }, i);
        const schedule = adhanProvider.daily(where, day, settings({ methodId }));
        for (const prayer of ['fajr', 'isha'] as const) {
          const time = timeOf(schedule, prayer).getTime() / 60_000 - i * 1440;
          if (Math.abs(time - (previous.get(prayer) ?? time)) > 5) {
            jumps.push(`${methodId} ${prayer} ${JSON.stringify(day)}`);
          }
          previous.set(prayer, time);
        }
        if (timeOf(schedule, 'isha') < timeOf(schedule, 'maghrib')) {
          jumps.push(`${methodId} Isha before Maghrib ${JSON.stringify(day)}`);
        }
      }
    }
    expect(jumps).toEqual([]);
  });

  it("Tehran's Maghrib is right where the sun only just reaches its angle", () => {
    // From Meeus' formulas: 132 minutes after sunset, not the 122 adhan gives.
    const tromso = place(69.6496, 18.956, 'Europe/Oslo');
    const at = (methodId: CalculationMethodId) => {
      const calc = settings({ methodId, highLatitudeRule: 'MiddleOfTheNight' });
      return timeOf(adhanProvider.daily(tromso, date('2027-05-03'), calc), 'maghrib').getTime();
    };
    expect((at('Tehran') - at('Kuwait')) / 60_000).toBe(132);
  });
});
