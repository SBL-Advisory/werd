import {
  CalculationMethod,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PolarCircleResolution,
  PrayerTimes,
} from 'adhan';

import type { CalculationSettings, PrayerName } from '@/state/settings-types';

import { addDays, calendarDateIn, daysBetween, type CalendarDate } from './zoned-date';

export const PRAYER_NAMES: readonly PrayerName[] = [
  'fajr',
  'sunrise',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];

/** Minute adjustments the settings screen allows, either way. */
export const MAX_ADJUSTMENT_MINUTES = 30;

/** A time is null when it cannot be calculated for that place and day. */
export type PrayerTime = { prayer: PrayerName; time: Date | null };

export type DailySchedule = { date: CalendarDate; times: PrayerTime[] };

/** A position and the IANA zone its calendar days are counted in. */
export type Place = { latitude: number; longitude: number; timeZone: string };

/** The app's only way to calculate prayer times; the library behind it can change. */
export interface PrayerCalculationProvider {
  daily(place: Place, date: CalendarDate, settings: CalculationSettings): DailySchedule;
}

function clampAdjustment(minutes: number | undefined): number {
  if (!Number.isFinite(minutes)) return 0;
  return Math.max(
    -MAX_ADJUSTMENT_MINUTES,
    Math.min(MAX_ADJUSTMENT_MINUTES, Math.round(minutes ?? 0)),
  );
}

export const adhanProvider: PrayerCalculationProvider = {
  daily(place, date, settings) {
    const coordinates = new Coordinates(place.latitude, place.longitude);
    const params = CalculationMethod[settings.methodId]();
    params.madhab = settings.asrMethod === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
    params.highLatitudeRule =
      settings.highLatitudeRule === 'recommended'
        ? HighLatitudeRule.recommended(coordinates)
        : HighLatitudeRule[settings.highLatitudeRule];
    // Inside the polar circles the sun may not rise or set at all. Times are then
    // taken from the nearest day on which it does (a default, see docs/DECISIONS.md).
    params.polarCircleResolution = PolarCircleResolution.AqrabYaum;
    for (const prayer of PRAYER_NAMES) {
      params.adjustments[prayer] = clampAdjustment(settings.adjustmentsMinutes[prayer]);
    }
    // adhan reads only the local year, month and day of this Date, and returns
    // absolute instants. Building it from the location's calendar date makes the
    // result independent of the phone's own time zone.
    const calculate = (d: CalendarDate) =>
      new PrayerTimes(coordinates, new Date(d.year, d.month - 1, d.day), params);
    let times = calculate(date);
    // adhan places each day at UTC midnight plus solar time. Where the zone is
    // about a day away from solar time (Samoa and Tonga, UTC+13 near 172 W), that
    // lands on the neighbouring local day, so the input day is shifted to match.
    const drift = daysBetween(date, calendarDateIn(times.dhuhr, place.timeZone));
    if (drift !== 0) times = calculate(addDays(date, -drift));
    return {
      date,
      times: PRAYER_NAMES.map((prayer) => {
        const time = times[prayer];
        return { prayer, time: Number.isFinite(time.getTime()) ? time : null };
      }),
    };
  },
};
