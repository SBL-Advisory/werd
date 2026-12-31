import type {
  DailySchedule,
  PrayerCalculationProvider,
} from '@/features/prayer/domain/prayer-calculation';
import {
  addDays,
  calendarDateIn,
  dateKey,
  type CalendarDate,
} from '@/features/prayer/domain/zoned-date';
import type { CalculationSettings, PrayerName, UserLocation } from '@/state/settings-types';

/** Prayer times of yesterday, today and tomorrow, in this order, and of any days after them. */
export type DaysAround = readonly [DailySchedule, DailySchedule, DailySchedule, ...DailySchedule[]];

/** What the azkar need to know about a day to tell which list and which round fits a moment. */
export type AzkarClock = {
  /** The location's, or the phone's without one. */
  timeZone: string;
  today: CalendarDate;
  /** To the day after tomorrow, whose waking hours can begin before its midnight. Null without a location. */
  schedules: DaysAround | null;
};

/** The five prayers, without sunrise. */
export const FARD: readonly PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export function timeOf(schedule: DailySchedule | undefined, prayer: PrayerName): number | null {
  return schedule?.times.find((t) => t.prayer === prayer)?.time?.getTime() ?? null;
}

let last: { key: string; clock: AzkarClock } | null = null;

/** The clock of the day `now` is on. The last one is kept: every screen asks for it each minute. */
export function azkarClock(
  provider: PrayerCalculationProvider,
  now: Date,
  timeZone: string,
  location: UserLocation | null,
  calculation: CalculationSettings,
): AzkarClock {
  const today = calendarDateIn(now, timeZone);
  const place = location ? [location.latitude, location.longitude] : null;
  const key = JSON.stringify([timeZone, dateKey(today), place, calculation]);
  if (last?.key !== key) {
    const daily = (offset: number) =>
      provider.daily(location!, addDays(today, offset), calculation);
    const schedules: DaysAround | null = location
      ? [daily(-1), daily(0), daily(1), daily(2)]
      : null;
    last = { key, clock: { timeZone, today, schedules } };
  }
  return last.clock;
}
