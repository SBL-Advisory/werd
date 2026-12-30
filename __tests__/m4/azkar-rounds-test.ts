import { azkarClock } from '@/features/azkar/domain/clock';
import { DAILY_LISTS, MY_WERD } from '@/features/azkar/domain/lists';
import { roundAfter, roundAt, roundId, roundToOpen } from '@/features/azkar/domain/rounds';
import { suggestList } from '@/features/azkar/domain/suggestion';
import { defaultCalculation } from '@/features/prayer/domain/default-calculation';
import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';
import type { CalculationSettings, UserLocation } from '@/state/settings-types';

const place = (
  latitude: number,
  longitude: number,
  timeZone: string,
  countryCode: string,
): UserLocation => ({
  latitude,
  longitude,
  timeZone,
  countryCode,
  cityId: null,
  displayName: 'Somewhere',
  displayNameAr: null,
  source: 'manual',
});

const CAIRO = place(30.0444, 31.2357, 'Africa/Cairo', 'EG');
const NANTES = place(47.2173, -1.5534, 'Europe/Paris', 'FR');
const TROMSO = place(69.6496, 18.956, 'Europe/Oslo', 'NO');

const LONDON = place(51.5074, -0.1278, 'Europe/London', 'GB');
const OSLO = place(59.9139, 10.7522, 'Europe/Oslo', 'NO');
/** In a short night Isha and Fajr then fall on the same minute. */
const middle = (countryCode: string): CalculationSettings => ({
  ...defaultCalculation(countryCode),
  highLatitudeRule: 'MiddleOfTheNight',
});

const clockOf = (
  now: Date,
  location: UserLocation | null,
  calculation?: CalculationSettings,
  timeZone = location?.timeZone ?? 'Africa/Cairo',
) =>
  azkarClock(
    adhanProvider,
    now,
    timeZone,
    location,
    calculation ?? defaultCalculation(location?.countryCode ?? null),
  );

/** The round of a list in Cairo in winter (UTC+2), by the clock there. */
const cairo = (list: string, day: number, time: string, location: UserLocation | null = CAIRO) => {
  const now = new Date(`2026-12-${day}T${time}:00+02:00`);
  const { day: of, part } = roundAt(list, now, clockOf(now, location));
  return `${of.slice(-2)} ${part}`.trim();
};

// In Cairo on 10 December 2026: Fajr 5:05, Dhuhr 11:47, Asr 14:36, Maghrib 16:55, Isha 18:17.
describe('the round of the moment', () => {
  it('reads the evening azkar apart from those of the morning, until the waking hours', () => {
    expect(cairo('morning-evening', 10, '05:30')).toBe('10 morning');
    expect(cairo('morning-evening', 10, '14:00')).toBe('10 morning');
    expect(cairo('morning-evening', 10, '15:00')).toBe('10 evening');
    expect(cairo('morning-evening', 11, '00:30')).toBe('10 evening');
    expect(cairo('morning-evening', 11, '04:30')).toBe('11 morning');
  });

  it('gives each prayer its own azkar', () => {
    const rounds = ['05:30', '12:03', '14:56', '17:13', '18:33'].map((time) =>
      cairo('after-prayer', 10, time),
    );
    expect(rounds).toEqual(['10 fajr', '10 dhuhr', '10 asr', '10 maghrib', '10 isha']);
    expect(cairo('after-prayer', 11, '00:30')).toBe('10 isha');
  });

  it('keeps a night in one piece, whenever sleep comes', () => {
    const night = ['20:00', '23:59'].map((time) => cairo('sleep', 10, time));
    const late = ['00:10', '04:30', '06:00'].map((time) => cairo('sleep', 11, time));
    expect(new Set([...night, ...late])).toEqual(new Set(['10']));
    expect(cairo('sleep', 11, '22:00')).toBe('11');
  });

  it('starts the waking azkar again at midnight, for those who rise early', () => {
    expect(cairo('waking', 10, '05:00')).toBe('10');
    expect(cairo('waking', 11, '01:30')).toBe('11');
  });

  it.each([MY_WERD, 'favorites', 'library:sec-1'])(
    'gives %s one round a day, from an hour and a half before Fajr',
    (list) => {
      expect(cairo(list, 10, '04:00')).toBe('10');
      expect(cairo(list, 10, '23:59')).toBe('10');
      expect(cairo(list, 11, '03:30')).toBe('10');
      expect(cairo(list, 11, '03:40')).toBe('11');
    },
  );

  it('does without prayer times when there is no location', () => {
    expect(cairo(MY_WERD, 11, '02:59', null)).toBe('10');
    expect(cairo(MY_WERD, 11, '03:00', null)).toBe('11');
    expect(cairo('morning-evening', 10, '14:59', null)).toBe('10 morning');
    expect(cairo('morning-evening', 10, '15:00', null)).toBe('10 evening');
    expect(cairo('sleep', 11, '00:30', null)).toBe('10');
    // The shortest time between two prayers is over an hour.
    expect(cairo('after-prayer', 10, '17:05', null)).toBe('10 hour-17');
    expect(cairo('after-prayer', 10, '18:20', null)).toBe('10 hour-18');
  });

  it('ends an hour round with the hour, in a zone half an hour off too', () => {
    const now = new Date('2026-12-10T10:15:20.500Z');
    const round = roundAt('after-prayer', now, clockOf(now, null, undefined, 'Asia/Kolkata'));
    expect(round).toMatchObject({ day: '2026-12-10', part: 'hour-15' });
    expect(new Date(round.start).toISOString()).toBe('2026-12-10T09:30:00.000Z');
    expect(round.end - round.start).toBe(3_600_000);
  });

  it('follows a changed calculation method', () => {
    const now = new Date('2026-12-10T15:00:00+02:00');
    const standard = defaultCalculation('EG');
    const hanafi = { ...standard, asrMethod: 'hanafi' as const };
    expect(roundAt('morning-evening', now, clockOf(now, CAIRO, standard)).part).toBe('evening');
    expect(roundAt('morning-evening', now, clockOf(now, CAIRO, hanafi)).part).toBe('morning');
  });

  it('stays in the evening until an Isha that falls after midnight', () => {
    const at = (time: string) => {
      const now = new Date(`2027-06-20T${time}:00+02:00`);
      const clock = clockOf(now, NANTES);
      return [
        roundAt('morning-evening', now, clock),
        roundAt('after-prayer', now, clock),
        roundAt(MY_WERD, now, clock),
      ].map(({ day, part }) => `${day.slice(-2)} ${part}`.trim());
    };
    expect(at('00:20')).toEqual(['19 evening', '19 maghrib', '19']);
    expect(at('00:55')[1]).toBe('19 isha');
  });
});

describe('a night whose Isha is as late as its Fajr', () => {
  it.each([
    ['London', LONDON, '2027-06-21T00:15:00+01:00'],
    ['Oslo', OSLO, '2027-06-21T00:15:00+02:00'],
  ])('stays the evening before until then: %s', (_, where, time) => {
    const now = new Date(time);
    const clock = clockOf(now, where, middle(where.countryCode!));
    expect(suggestList(now, clock.schedules!)?.moment).toBe('evening');
    expect(roundAt('morning-evening', now, clock)).toMatchObject({
      day: '2027-06-20',
      part: 'evening',
    });
    expect(roundAt(MY_WERD, now, clock).day).toBe('2027-06-20');
    // The day starts at Fajr, not later.
    const fajr = clock.schedules![1].times.find((t) => t.prayer === 'fajr')!.time!;
    expect(roundAt('morning-evening', fajr, clock)).toMatchObject({
      day: '2027-06-21',
      part: 'morning',
      start: fajr.getTime(),
    });
  });
});

describe('rounds through the year', () => {
  it.each<[string, UserLocation, string, CalculationSettings]>([
    ['Cairo', CAIRO, '2027-01-05', defaultCalculation('EG')],
    ['Cairo when the clocks change', CAIRO, '2027-04-29', defaultCalculation('EG')],
    ['Nantes in June', NANTES, '2027-06-19', defaultCalculation('FR')],
    ['Tromso in June', TROMSO, '2027-06-19', defaultCalculation('NO')],
    ['Tromso in December', TROMSO, '2027-12-20', defaultCalculation('NO')],
    ['London, middle of the night', LONDON, '2027-06-19', middle('GB')],
    ['Oslo, middle of the night', OSLO, '2027-06-19', middle('NO')],
  ])(
    'follow one another without a gap, and never end in a suggested time: %s',
    (_, where, from, rule) => {
      const step = 11 * 60_000;
      const first = Date.parse(`${from}T00:00:00Z`);
      const checked = new Set<string>();
      // The rounds a list was last suggested in, by its heading.
      const seen = new Map<string, { round: string; until: number }>();
      for (let t = first; t < first + 4 * 86_400_000; t += step) {
        const now = new Date(t);
        const clock = clockOf(now, where, rule);
        for (const list of [...DAILY_LISTS, MY_WERD]) {
          const round = roundAt(list, now, clock);
          if (checked.has(roundId(round))) continue;
          checked.add(roundId(round));
          expect(round.start).toBeLessThanOrEqual(t);
          expect(round.end).toBeGreaterThan(t);
          const next = roundAfter(round, clock);
          expect(next.start).toBe(round.end);
          // The same whichever day it is asked on.
          const later = new Date(round.end);
          expect(roundId(roundAt(list, later, clockOf(later, where, rule)))).toBe(roundId(next));
        }
        const { list, moment } = suggestList(now, clock.schedules!) ?? {};
        if (!list || !moment) continue;
        const round = roundId(roundAt(list, now, clock));
        const last = seen.get(list);
        if (last && last.until === t - step) {
          // One stretch of suggesting a list stays in one round, unless a prayer came in.
          if (moment !== 'afterPrayer') expect(round).toBe(last.round);
        } else if (last && moment !== 'evening') {
          // A list suggested again is a new round: never one that was read before.
          // The evening alone goes on, after the azkar of Maghrib.
          expect(round).not.toBe(last.round);
        }
        seen.set(list, { round, until: t });
      }
      expect([...seen.keys()].sort()).toEqual(
        expect.arrayContaining(['after-prayer', 'morning-evening']),
      );
    },
  );
});

describe('a round asked for by a reminder', () => {
  const open = (time: string, day: string, part: string) => {
    const now = new Date(`${time}:00+02:00`);
    const round = roundToOpen('morning-evening', now, clockOf(now, CAIRO), { day, part });
    return `${round.day.slice(-2)} ${round.part}`;
  };

  it('opens before its start when it is the next one', () => {
    expect(open('2026-12-10T14:00', '2026-12-10', 'evening')).toBe('10 evening');
    expect(open('2026-12-10T03:00', '2026-12-10', 'morning')).toBe('10 morning');
  });

  it('gives way to the present one when it is tapped late, or set past midnight', () => {
    expect(open('2026-12-11T08:00', '2026-12-10', 'evening')).toBe('11 morning');
    expect(open('2026-12-11T00:15', '2026-12-11', 'evening')).toBe('10 evening');
  });
});
