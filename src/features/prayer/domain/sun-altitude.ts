import { addDays, type CalendarDate } from './zoned-date';

const MINUTE = 60_000;
const DAY = 86_400_000;
const RAD = Math.PI / 180;

/**
 * Times found by searching for the moment the sun is at an altitude. adhan 4.4.6
 * corrects its first guess of such a time once, which goes wrong where the sun's
 * altitude hardly changes: at noon in a polar winter (Asr), and at midnight on a
 * night the sun only just reaches the angle of Isha or Fajr. Its unreleased code
 * searches as this file does; remove this file with that update.
 */

/** The sun's altitude when its edge touches the horizon, and when all of it is above. */
const SUNSET_ALTITUDE = -50 / 60;
const FULL_DISC_ALTITUDE = 16 / 60;

/**
 * Past this latitude adhan's Asr is replaced by `lowSunAsr`. adhan's is within 2
 * minutes up to 60 degrees, 5 minutes off at 65, and before Dhuhr or after Maghrib
 * on some days past 66.
 */
export const LOW_SUN_LATITUDE = 60;

/**
 * adhan's time for an angle stands on nights the sun goes at least this many
 * degrees below it, where it is within a minute. Nearer than that it is up to 10
 * minutes off, and within half a degree up to hours.
 */
const TRUSTED_DEPTH = 2;

/**
 * The sun's hour angle and altitude in degrees, by the low-precision formulas of
 * the Astronomical Almanac (good to about 0.01 degrees from 1950 to 2050).
 */
function sunAt(instant: number, latitude: number, longitude: number) {
  const days = instant / DAY - 10957.5; // from J2000.0
  const anomaly = (357.528 + 0.9856003 * days) * RAD;
  const eclipticLongitude =
    (280.46 + 0.9856474 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const obliquity = (23.439 - 0.0000004 * days) * RAD;
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(eclipticLongitude));
  const rightAscension =
    Math.atan2(Math.cos(obliquity) * Math.sin(eclipticLongitude), Math.cos(eclipticLongitude)) /
    RAD;
  const turn = 280.46061837 + 360.98564736629 * days + longitude - rightAscension;
  const hourAngle = turn - 360 * Math.round(turn / 360);
  const altitude =
    Math.asin(
      Math.sin(latitude * RAD) * Math.sin(declination) +
        Math.cos(latitude * RAD) * Math.cos(declination) * Math.cos(hourAngle * RAD),
    ) / RAD;
  return { hourAngle, altitude };
}

/** The instant the sun is highest on that day. */
function solarNoon({ year, month, day }: CalendarDate, longitude: number): number {
  const minutesPerDegree = 4;
  let noon = Date.UTC(year, month - 1, day, 12) - longitude * minutesPerDegree * MINUTE;
  for (let i = 0; i < 2; i++) {
    noon -= sunAt(noon, 0, longitude).hourAngle * minutesPerDegree * MINUTE;
  }
  return noon;
}

/**
 * The instant the sun is at an altitude between `high`, when it is above that, and
 * `low`, when it is below. `low` may come first: the sun then rises between them.
 */
function instantAtAltitude(
  altitudeAt: (instant: number) => number,
  altitude: number,
  high: number,
  low: number,
): number {
  // The sun only goes one way between noon and midnight, so halving the span that
  // holds the altitude always closes in on the one time it is reached.
  while (Math.abs(low - high) > 500) {
    const middle = (high + low) / 2;
    if (altitudeAt(middle) > altitude) high = middle;
    else low = middle;
  }
  return low;
}

/**
 * When the sun is `angle` degrees below the horizon, on a night adhan's own time for
 * it cannot be trusted. 'never' when the sun does not go that low. Null when adhan's
 * time stands, and on days without a sunrise or sunset, which adhan takes from
 * another day.
 */
export function shallowTwilight(
  date: CalendarDate,
  place: { latitude: number; longitude: number },
  angle: number,
  side: 'morning' | 'evening',
): number | 'never' | null {
  const altitudeAt = (instant: number) => sunAt(instant, place.latitude, place.longitude).altitude;
  const noon = solarNoon(date, place.longitude);
  const midnight = noon + (side === 'evening' ? DAY / 2 : -DAY / 2);
  const lowest = altitudeAt(midnight);
  if (altitudeAt(noon) <= SUNSET_ALTITUDE || lowest >= SUNSET_ALTITUDE) return null;
  if (lowest <= -angle - TRUSTED_DEPTH) return null;
  if (lowest >= -angle) return 'never';
  return instantAtAltitude(altitudeAt, -angle, noon, midnight);
}

/**
 * The instant a shadow has grown by `shadowLength` times the height of what casts
 * it since noon. Null on a day the sun does not set, or is too low for a shadow.
 */
function asrOn(
  date: CalendarDate,
  latitude: number,
  longitude: number,
  shadowLength: number,
): { noon: number; asr: number } | null {
  const altitudeAt = (instant: number) => sunAt(instant, latitude, longitude).altitude;
  const noon = solarNoon(date, longitude);
  const noonAltitude = altitudeAt(noon);
  if (noonAltitude <= FULL_DISC_ALTITUDE) return null;
  const asrAltitude = Math.atan(1 / (shadowLength + 1 / Math.tan(noonAltitude * RAD))) / RAD;
  if (asrAltitude <= FULL_DISC_ALTITUDE) return null;
  const midnight = noon + DAY / 2;
  if (altitudeAt(midnight) >= SUNSET_ALTITUDE) return null;
  return { noon, asr: instantAtAltitude(altitudeAt, asrAltitude, noon, midnight) };
}

/**
 * Asr on `date`. Where that day has none that `accept` allows, it is as long after
 * the shown day's `noon` as on the closest day that has one, as the other times are
 * taken from the closest day when the sun does not rise or set.
 */
export function lowSunAsr(
  date: CalendarDate,
  place: { latitude: number; longitude: number },
  shadowLength: number,
  noon: number,
  accept: (asr: number) => boolean,
): number | null {
  for (let distance = 0; distance <= 183; distance++) {
    for (const offset of distance === 0 ? [0] : [distance, -distance]) {
      const found = asrOn(addDays(date, offset), place.latitude, place.longitude, shadowLength);
      if (!found) continue;
      const asr = offset === 0 ? found.asr : noon + found.asr - found.noon;
      if (accept(asr)) return asr;
    }
  }
  return null;
}
