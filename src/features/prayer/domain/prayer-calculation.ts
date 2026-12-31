import {
  CalculationMethod,
  type CalculationParameters,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PolarCircleResolution,
  PrayerTimes,
  Rounding,
} from 'adhan';

import { hijriParts } from '@/features/calendar/domain/month';
import type { CalculationSettings, PrayerName } from '@/state/settings-types';

import { LOW_SUN_LATITUDE, lowSunAsr, shallowTwilight } from './sun-altitude';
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

const MINUTE = 60_000;

const RAMADAN = 9;
/** Minutes from Maghrib to Isha in the Umm al-Qura timetable during Ramadan; 90 in other months. */
const UMM_AL_QURA_RAMADAN_ISHA = 120;

/** adhan's Moonsighting Committee takes a seventh of the night from here on, not an angle. */
const MOONSIGHTING_SEVENTH_LATITUDE = 55;

/** An angle the sun never reaches at the latitudes it is used for. */
const UNREACHABLE_ANGLE = 90;

type Minutes = Record<PrayerName, number>;

/**
 * adhan's times in whole minutes, without the minutes the method and the user add,
 * so that they compare as the sun gives them. NaN where there is none.
 */
function plainMinutes(times: PrayerTimes, params: CalculationParameters): Minutes {
  const minutes = {} as Minutes;
  for (const prayer of PRAYER_NAMES) {
    // adhan rounds to the minute but leaves milliseconds on a time set by the
    // high-latitude rule, which would keep it "next" for its whole first minute.
    minutes[prayer] = Math.floor(times[prayer].getTime() / MINUTE) - addedMinutes(params, prayer);
  }
  return minutes;
}

function addedMinutes(params: CalculationParameters, prayer: PrayerName): number {
  return params.methodAdjustments[prayer] + params.adjustments[prayer];
}

/** An instant in whole minutes, rounded as the method asks. */
function toMinutes(instant: number, params: CalculationParameters): number {
  return (params.rounding === Rounding.Up ? Math.ceil : Math.round)(instant / MINUTE);
}

/**
 * Fajr, Isha and Tehran's Maghrib on nights the sun only just reaches their angle,
 * or does not. adhan's rules stay as they are: Isha is the earlier, and Fajr the
 * later, of the time of the angle and the limit of the high-latitude rule.
 */
function correctShallowTwilight(
  minutes: Minutes,
  params: CalculationParameters,
  place: Place,
  day: CalendarDate,
  calculate: (params: CalculationParameters) => PrayerTimes,
): void {
  const seventh =
    params.method === 'MoonsightingCommittee' && place.latitude >= MOONSIGHTING_SEVENTH_LATITUDE;
  if (seventh) return;
  const at = (angle: number, side: 'morning' | 'evening') =>
    angle > 0 ? shallowTwilight(day, place, angle, side) : null;
  const fajr = at(params.fajrAngle, 'morning');
  const isha = params.ishaInterval > 0 ? null : at(params.ishaAngle, 'evening');
  const maghrib = at(params.maghribAngle, 'evening');
  if (fajr === null && isha === null && maghrib === null) return;

  // With angles that are never reached, adhan gives the limits themselves. The
  // night's portions are kept: one of the rules works them out from the angles.
  const portions = params.nightPortions();
  const limitParams = Object.assign(CalculationMethod.Other(), params, {
    fajrAngle: UNREACHABLE_ANGLE,
    ishaAngle: UNREACHABLE_ANGLE,
    nightPortions: () => portions,
  });
  const limitTimes = calculate(limitParams);
  const limits = plainMinutes(limitTimes, params);
  const within = (time: number | 'never', limit: number, pick: (...n: number[]) => number) =>
    time === 'never' ? limit : pick(toMinutes(time, params), limit);
  if (fajr !== null) minutes.fajr = within(fajr, limits.fajr, Math.max);
  if (isha !== null) minutes.isha = within(isha, limits.isha, Math.min);
  if (params.maghribAngle > 0) {
    const sunset = Math.floor(limitTimes.sunset.getTime() / MINUTE);
    const byAngle =
      maghrib === null ? limits.maghrib : maghrib === 'never' ? sunset : toMinutes(maghrib, params);
    // adhan keeps sunset where the angle would come after Isha.
    minutes.maghrib = byAngle <= minutes.isha ? byAngle : sunset;
  }
}

export const adhanProvider: PrayerCalculationProvider = {
  daily(place, date, settings) {
    const coordinates = new Coordinates(place.latitude, place.longitude);
    const params = CalculationMethod[settings.methodId]();
    params.madhab = settings.asrMethod === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
    // By the Umm al-Qura calendar's own date, not the user's adjusted one: the
    // timetable gives each civil day's Isha by the month printed on that day.
    if (settings.methodId === 'UmmAlQura' && hijriParts(date, 0)?.month === RAMADAN) {
      params.ishaInterval = UMM_AL_QURA_RAMADAN_ISHA;
    }
    // adhan 4.4.6 looks for latitudes above 48 without minding the sign, so the
    // far south is asked about as the same latitude in the north.
    params.highLatitudeRule =
      settings.highLatitudeRule === 'recommended'
        ? HighLatitudeRule.recommended(new Coordinates(Math.abs(place.latitude), place.longitude))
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
    const calculate = (d: CalendarDate, p = params) =>
      new PrayerTimes(coordinates, new Date(d.year, d.month - 1, d.day), p);
    let day = date;
    let times = calculate(day);
    // adhan places each day at UTC midnight plus solar time. Where the zone is
    // about a day away from solar time (Samoa and Tonga, UTC+13 near 172 W), that
    // lands on the neighbouring local day, so the input day is shifted to match.
    const drift = daysBetween(date, calendarDateIn(times.dhuhr, place.timeZone));
    if (drift !== 0) {
      day = addDays(date, -drift);
      times = calculate(day);
    }

    const minutes = plainMinutes(times, params);
    correctShallowTwilight(minutes, params, place, day, (p) => calculate(day, p));
    if (Math.abs(place.latitude) > LOW_SUN_LATITUDE) {
      const added = params.methodAdjustments;
      const asr = lowSunAsr(
        day,
        place,
        settings.asrMethod === 'hanafi' ? 2 : 1,
        minutes.dhuhr * MINUTE,
        // As shown, but for the user's own minutes, which may put times in any order.
        (instant) => {
          const shown = toMinutes(instant, params) + added.asr;
          return shown > minutes.dhuhr + added.dhuhr && shown < minutes.maghrib + added.maghrib;
        },
      );
      minutes.asr = asr === null ? NaN : toMinutes(asr, params);
    }

    return {
      date,
      times: PRAYER_NAMES.map((prayer) => {
        const instant = (minutes[prayer] + addedMinutes(params, prayer)) * MINUTE;
        return { prayer, time: Number.isFinite(instant) ? new Date(instant) : null };
      }),
    };
  },
};
