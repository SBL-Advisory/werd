import type { CalculationSettings, PrayerName, UserLocation } from '@/state/settings-types';

import type { DailySchedule, PrayerCalculationProvider } from './prayer-calculation';
import { addDays, calendarDateIn, type CalendarDate } from './zoned-date';

export type UpcomingPrayer = { prayer: PrayerName; time: Date };

export type PrayerDay = {
  /** Today in the location's time zone. */
  date: CalendarDate;
  schedule: DailySchedule;
  next: UpcomingPrayer | null;
  /** The prayer whose time began last, at or before `now`: the one the day is in. */
  previous: UpcomingPrayer | null;
};

/** Sunrise is shown but is not a prayer, so it is never "next". */
const PRAYERS_ONLY = (prayer: PrayerName) => prayer !== 'sunrise';

/**
 * Today's schedule in the location's time zone, the first prayer after `now`
 * and the last one before it. Both are looked for across yesterday, today and
 * tomorrow, because Isha can fall after midnight, after Isha the next prayer is
 * tomorrow's Fajr, and before Fajr the last one is yesterday's Isha.
 */
export function prayerDay(
  provider: PrayerCalculationProvider,
  location: UserLocation,
  settings: CalculationSettings,
  now: Date,
  schedules: (date: CalendarDate) => DailySchedule = (date) =>
    provider.daily(location, date, settings),
): PrayerDay {
  const today = calendarDateIn(now, location.timeZone);
  let next: UpcomingPrayer | null = null;
  let previous: UpcomingPrayer | null = null;
  for (const offset of [-1, 0, 1, 2]) {
    for (const { prayer, time } of schedules(addDays(today, offset)).times) {
      if (!time || !PRAYERS_ONLY(prayer)) continue;
      if (time.getTime() <= now.getTime()) {
        if (!previous || time.getTime() > previous.time.getTime()) previous = { prayer, time };
      } else if (!next || time.getTime() < next.time.getTime()) {
        next = { prayer, time };
      }
    }
  }
  return { date: today, schedule: schedules(today), next, previous };
}

/** Whole seconds until an instant, never negative. */
export function secondsUntil(time: Date, now: Date): number {
  return Math.max(0, Math.ceil((time.getTime() - now.getTime()) / 1000));
}

export function splitDuration(totalSeconds: number): {
  hours: number;
  minutes: number;
  seconds: number;
} {
  return {
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}
