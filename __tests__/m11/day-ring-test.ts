import {
  dayRing,
  minutesOfDay,
  ringAngle,
  SEED_CLEARANCE_MINUTES,
  SEED_MINUTES,
} from '@/features/prayer/domain/day-ring';
import type { PrayerTime } from '@/features/prayer/domain/prayer-calculation';
import { prayerDay } from '@/features/prayer/domain/schedule';
import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';
import { threadRows } from '@/features/prayer/domain/thread';
import type { CalculationSettings, PrayerName, UserLocation } from '@/state/settings-types';

const ZONE = 'Asia/Riyadh';
/** A time on 8 March 2026 as the clock reads in Riyadh, which is three hours ahead of UTC all year. */
const at = (clock: string, day = 8) =>
  new Date(`2026-03-${String(day).padStart(2, '0')}T${clock}:00+03:00`);

const TIMES: PrayerTime[] = [
  { prayer: 'fajr', time: at('05:00') },
  { prayer: 'sunrise', time: at('06:20') },
  { prayer: 'dhuhr', time: at('12:30') },
  { prayer: 'asr', time: at('15:50') },
  { prayer: 'maghrib', time: at('18:25') },
  { prayer: 'isha', time: at('19:55') },
];

const states = (ring: ReturnType<typeof dayRing>) =>
  Object.fromEntries(ring.markers.map((m) => [m.prayer, m.state])) as Record<PrayerName, string>;

describe('the ring as a 24-hour clock', () => {
  it('has noon at the top and midnight at the bottom, clockwise', () => {
    expect(ringAngle(12 * 60)).toBe(0);
    expect(ringAngle(18 * 60)).toBe(90);
    expect(ringAngle(0)).toBe(180);
    expect(ringAngle(6 * 60)).toBe(270);
  });

  it("reads the clock of the location's time zone", () => {
    expect(minutesOfDay(new Date('2026-03-08T21:30:00Z'), ZONE)).toBe(30);
    expect(minutesOfDay(new Date('2026-03-08T21:30:00Z'), 'UTC')).toBe(21 * 60 + 30);
  });
});

describe('the day as a ring of beads', () => {
  const now = at('16:40');
  const ring = dayRing(TIMES, { prayer: 'maghrib', time: at('18:25') }, now, ZONE);

  it('marks the times behind now, the next prayer and the times ahead', () => {
    expect(states(ring)).toEqual({
      fajr: 'passed',
      sunrise: 'passed',
      dhuhr: 'passed',
      asr: 'passed',
      maghrib: 'next',
      isha: 'upcoming',
    });
    expect(ring.nowAngle).toBe(ringAngle(16 * 60 + 40));
  });

  it('leaves the small beads near a time out', () => {
    expect(ring.seeds.length).toBeLessThan((24 * 60) / SEED_MINUTES);
    for (const seed of ring.seeds) {
      for (const { time } of TIMES) {
        const gap = Math.abs(seed.minutes - minutesOfDay(time as Date, ZONE));
        expect(Math.min(gap, 24 * 60 - gap)).toBeGreaterThanOrEqual(SEED_CLEARANCE_MINUTES);
      }
    }
  });

  it('colours the small beads behind now, on the way to the next prayer, and after it', () => {
    const state = (clock: string) => {
      const [h, m] = clock.split(':').map(Number);
      return ring.seeds.find((s) => s.minutes === (h ?? 0) * 60 + (m ?? 0))?.state;
    };
    expect(state('09:00')).toBe('passed');
    expect(state('16:40')).toBe('passed');
    expect(state('17:00')).toBe('coming');
    expect(state('18:00')).toBe('coming');
    expect(state('21:00')).toBe('rest');
  });

  it("marks the Fajr bead after Isha, when the next prayer is tomorrow's Fajr", () => {
    const late = dayRing(TIMES, { prayer: 'fajr', time: at('04:59', 9) }, at('22:00'), ZONE);
    expect(states(late)).toMatchObject({ fajr: 'next', isha: 'passed', maghrib: 'passed' });
    const seed = (minutes: number) => late.seeds.find((s) => s.minutes === minutes)?.state;
    // The way to Fajr runs through midnight.
    expect(seed(23 * 60)).toBe('coming');
    expect(seed(2 * 60)).toBe('coming');
    expect(seed(10 * 60)).toBe('passed');
  });

  it("gives the next prayer's bead the next prayer's own time, not today's", () => {
    const tomorrow = at('04:59', 9);
    const late = dayRing(TIMES, { prayer: 'fajr', time: tomorrow }, at('22:00'), ZONE);
    const fajr = late.markers.find((m) => m.prayer === 'fajr');
    expect(fajr?.time).toEqual(tomorrow);
    expect(fajr?.angle).toBe(ringAngle(4 * 60 + 59));
  });

  it('has every time ahead before Fajr, with Fajr next', () => {
    const early = dayRing(TIMES, { prayer: 'fajr', time: at('05:00') }, at('03:10'), ZONE);
    expect(states(early)).toEqual({
      fajr: 'next',
      sunrise: 'upcoming',
      dhuhr: 'upcoming',
      asr: 'upcoming',
      maghrib: 'upcoming',
      isha: 'upcoming',
    });
    const seed = (minutes: number) => early.seeds.find((s) => s.minutes === minutes)?.state;
    expect(seed(60)).toBe('passed');
    expect(seed(4 * 60)).toBe('coming');
    expect(seed(9 * 60)).toBe('rest');
  });

  it("marks an Isha that falls after midnight with last night's time", () => {
    // Just after midnight the next prayer is still last night's Isha, at 00:40 today.
    const lastNight = at('00:40');
    const ring = dayRing(TIMES, { prayer: 'isha', time: lastNight }, at('00:10'), ZONE);
    const isha = ring.markers.find((m) => m.prayer === 'isha');
    expect(isha).toMatchObject({ state: 'next', time: lastNight, angle: ringAngle(40) });
    expect(states(ring).fajr).toBe('upcoming');
    expect(ring.seeds.find((s) => s.minutes === 3 * 60)?.state).toBe('rest');
  });

  it('colours no bead as on the way when the next prayer is a day or more ahead', () => {
    const far = dayRing(TIMES, { prayer: 'dhuhr', time: at('12:30', 10) }, at('16:40'), ZONE);
    expect(far.seeds.some((s) => s.state === 'coming')).toBe(false);
  });

  it('leaves out a time that could not be calculated', () => {
    const partial = TIMES.map((p) => (p.prayer === 'isha' ? { ...p, time: null } : p));
    expect(dayRing(partial, null, now, ZONE).markers.map((m) => m.prayer)).not.toContain('isha');
  });
});

describe('the day as rows of a thread', () => {
  const kinds = (rows: ReturnType<typeof threadRows>) =>
    rows.map((row) =>
      row.kind === 'time' ? row.prayer : `${row.kind}${'prayer' in row ? `:${row.prayer}` : ''}`,
    );

  it('puts now where it falls and the next prayer in its own place', () => {
    const rows = threadRows(TIMES, { prayer: 'maghrib', time: at('18:25') }, at('16:40'));
    expect(kinds(rows)).toEqual(['fajr', 'sunrise', 'dhuhr', 'asr', 'now', 'next:maghrib', 'isha']);
    expect(rows[0]).toMatchObject({ passed: true });
    expect(rows[6]).toMatchObject({ passed: false });
  });

  it('keeps sunrise between now and the next prayer', () => {
    const rows = threadRows(TIMES, { prayer: 'dhuhr', time: at('12:30') }, at('05:30'));
    expect(kinds(rows)).toEqual(['fajr', 'now', 'sunrise', 'next:dhuhr', 'asr', 'maghrib', 'isha']);
  });

  it("ends with now and tomorrow's Fajr after Isha", () => {
    const rows = threadRows(TIMES, { prayer: 'fajr', time: at('04:59', 9) }, at('22:00'));
    expect(kinds(rows).slice(-3)).toEqual(['isha', 'now', 'next:fajr']);
    expect(rows).toHaveLength(8);
  });

  it('starts with now and an Isha that falls after midnight', () => {
    const rows = threadRows(TIMES, { prayer: 'isha', time: at('00:40') }, at('00:10'));
    expect(kinds(rows).slice(0, 3)).toEqual(['now', 'next:isha', 'fajr']);
  });

  it('has only now when there is no next prayer', () => {
    expect(kinds(threadRows(TIMES, null, at('22:00'))).slice(-2)).toEqual(['isha', 'now']);
  });

  it('keeps a time that could not be calculated in its place, neither passed nor before now', () => {
    const partial = TIMES.map((p) => (p.prayer === 'sunrise' ? { ...p, time: null } : p));
    const rows = threadRows(partial, { prayer: 'dhuhr', time: at('12:30') }, at('05:30'));
    expect(kinds(rows)).toEqual(['fajr', 'sunrise', 'now', 'next:dhuhr', 'asr', 'maghrib', 'isha']);
    expect(rows[1]).toMatchObject({ kind: 'time', time: null, passed: false });
  });
});

describe('the prayer the day is in', () => {
  const makkah: UserLocation = {
    latitude: 21.4225,
    longitude: 39.8262,
    cityId: null,
    countryCode: 'SA',
    displayName: 'Makkah',
    displayNameAr: null,
    timeZone: ZONE,
    source: 'manual',
  };
  const settings: CalculationSettings = {
    methodId: 'UmmAlQura',
    asrMethod: 'standard',
    highLatitudeRule: 'recommended',
    adjustmentsMinutes: {},
  };
  const timeOf = (day: number, prayer: PrayerName) =>
    adhanProvider
      .daily(makkah, { year: 2026, month: 3, day }, settings)
      .times.find((p) => p.prayer === prayer)?.time as Date;

  it('is the last prayer whose time has come, never sunrise', () => {
    const now = new Date(timeOf(8, 'sunrise').getTime() + 60_000);
    expect(prayerDay(adhanProvider, makkah, settings, now).previous).toEqual({
      prayer: 'fajr',
      time: timeOf(8, 'fajr'),
    });
  });

  it("is yesterday's Isha before Fajr", () => {
    const now = new Date(timeOf(8, 'fajr').getTime() - 60_000);
    expect(prayerDay(adhanProvider, makkah, settings, now).previous).toEqual({
      prayer: 'isha',
      time: timeOf(7, 'isha'),
    });
  });

  it('is a prayer at the minute it begins', () => {
    const now = timeOf(8, 'asr');
    const day = prayerDay(adhanProvider, makkah, settings, now);
    expect(day.previous?.prayer).toBe('asr');
    expect(day.next?.prayer).toBe('maghrib');
  });
});
