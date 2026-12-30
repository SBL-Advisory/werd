import { isValidTimeZone, utcOffsetMinutes } from '@/features/prayer/domain/zoned-date';
import { signedNumber } from '@/i18n/numbers';
import type { Language, UserLocation } from '@/state/settings-types';

import { cityArea, cityName, findCity, nearestCity, type City } from './cities';
import {
  isZoneOfPlace,
  knownPhoneZone,
  samePlaceZone,
  sameClock,
  zoneInOwnCountry,
} from './phone-zone';
import { countryOfZone, namesOf, presentName } from './zones';

/**
 * Within this distance a device position takes the nearest city's name and time
 * zone. Farther out (at sea, in remote areas) it keeps the phone's time zone,
 * which the network sets for where the phone is.
 */
export const NEAREST_CITY_KM = 150;
/** Within this distance of a city in the phone's zone, that zone may be from across a border. */
const ACROSS_BORDER_KM = 300;
/** How many times as far as the nearest city another one still counts as near. */
const MUCH_FARTHER = 4;
/** Within this distance people cross a border and return on the same day. */
const COMMUTE_KM = 100;

/**
 * The zone if this phone knows it, else another of its names, else the fallback.
 * A phone whose time zone data predates a rename does not know the new name,
 * and formatting with it would throw.
 */
export function usableTimeZone(zone: string, fallback: string): string {
  if (isValidTimeZone(zone)) return zone;
  return namesOf(zone).find((name) => isValidTimeZone(name)) ?? fallback;
}

/**
 * "24.470° N, 39.600° E", or in Arabic "24.470° ش، 39.600° ق". Hemisphere
 * letters instead of minus signs keep the reading order right in both
 * directions.
 */
export function coordinatesLabel(latitude: number, longitude: number, language: Language): string {
  const [north, south, east, west, separator] =
    language === 'ar' ? ['ش', 'ج', 'ق', 'غ', '، '] : ['N', 'S', 'E', 'W', ', '];
  const part = (value: number, positive: string, negative: string) => {
    return `${signedNumber(`${Math.abs(value).toFixed(3)}°`, language)} ${value < 0 ? negative : positive}`;
  };
  return `${part(latitude, north, south)}${separator}${part(longitude, east, west)}`;
}

/**
 * The line under each city of a result list, by city id: where it is, and its
 * coordinates too when another result would read the same, as two places of one
 * name in one region do.
 */
export function cityDetails(cities: readonly City[], language: Language): Map<number, string> {
  const label = (city: City) => `${cityName(city, language)}|${cityArea(city, language)}`;
  const uses = new Map<string, number>();
  for (const city of cities) uses.set(label(city), (uses.get(label(city)) ?? 0) + 1);
  return new Map(
    cities.map((city) => {
      const area = cityArea(city, language);
      const position = coordinatesLabel(city.latitude, city.longitude, language);
      return [city.id, uses.get(label(city)) === 1 ? area : `${area} · ${position}`];
    }),
  );
}

function namedAfter(city: City) {
  return {
    cityId: city.id,
    countryCode: city.countryCode,
    displayName: `${cityName(city, 'en')}, ${cityArea(city, 'en')}`,
    displayNameAr: `${cityName(city, 'ar')}، ${cityArea(city, 'ar')}`,
  };
}

/**
 * The city within reach that a position is named after. Near a border the
 * nearest one can be on the other side, on a clock that agrees with the phone's
 * for a part of the year only. The nearest city of the phone's own zone then
 * comes first. Where that is in another country and much farther away, the
 * phone may as well have picked up the zone from across the border: the country
 * is in doubt, and there is no city to name.
 */
function cityFor(latitude: number, longitude: number, phoneZone: string): City | null {
  const nearest = nearestCity(latitude, longitude);
  if (!nearest || nearest.km > NEAREST_CITY_KM) return null;
  // UTC, or an offset set by hand, says nothing about where the phone is.
  if (!countryOfZone(phoneZone)) return nearest.city;
  if (sameClock(usableTimeZone(nearest.city.timeZone, phoneZone), phoneZone)) return nearest.city;
  const own = nearestCity(
    latitude,
    longitude,
    (zone) => presentName(zone) === presentName(phoneZone),
  );
  if (!own || own.km > ACROSS_BORDER_KM) return nearest.city;
  const within = own.km <= NEAREST_CITY_KM;
  if (own.city.countryCode === nearest.city.countryCode) return within ? own.city : nearest.city;
  return within && own.km <= MUCH_FARTHER * nearest.km ? own.city : null;
}

/**
 * Names a device position after a city near it and takes that city's zone, but
 * only when the city's clock agrees with the phone's. Where it is an hour apart,
 * the phone's network-set zone is the better guide, and the position keeps its
 * coordinates as its name. It then has no country either, so no calculation
 * method is suggested for one that may be wrong.
 */
export function locationAtPosition(
  latitude: number,
  longitude: number,
  deviceTimeZone: string,
  now = new Date(),
): UserLocation {
  const city = cityFor(latitude, longitude, deviceTimeZone);
  const cityZone = city ? usableTimeZone(city.timeZone, deviceTimeZone) : deviceTimeZone;
  const clocksAgree =
    !countryOfZone(deviceTimeZone) ||
    utcOffsetMinutes(now, cityZone) === utcOffsetMinutes(now, deviceTimeZone);
  const phoneTimeZone = knownPhoneZone(deviceTimeZone);
  const base = { latitude, longitude, phoneTimeZone, source: 'device' as const };
  if (city && clocksAgree) return { ...base, ...namedAfter(city), timeZone: cityZone };
  return {
    ...base,
    cityId: null,
    countryCode: null,
    displayName: coordinatesLabel(latitude, longitude, 'en'),
    displayNameAr: coordinatesLabel(latitude, longitude, 'ar'),
    timeZone: deviceTimeZone,
  };
}

export function locationOfCity(city: City, deviceTimeZone: string): UserLocation {
  return {
    latitude: city.latitude,
    longitude: city.longitude,
    ...namedAfter(city),
    timeZone: usableTimeZone(city.timeZone, deviceTimeZone),
    phoneTimeZone: knownPhoneZone(deviceTimeZone),
    source: 'manual',
  };
}

/**
 * The zone of the saved city itself when the phone is on it again but the place
 * is shown in another, which the user once chose for it. Else null.
 */
export function ownZoneToRestore(location: UserLocation, phoneZone: string): string | null {
  const { cityId, countryCode, timeZone } = location;
  if (cityId === null || samePlaceZone(timeZone, phoneZone)) return null;
  // The city list is large and this runs on Home, so it is only read where another zone
  // was chosen for the city, or may have been: on a journey abroad neither holds.
  const mayDiffer = zoneInOwnCountry(location) === undefined;
  if (!mayDiffer && countryOfZone(phoneZone) !== countryCode) return null;
  const city = findCity(cityId);
  if (!city || !isZoneOfPlace({ ...location, timeZone: city.timeZone }, phoneZone)) return null;
  return usableTimeZone(city.timeZone, phoneZone);
}

/**
 * Whether the place lies close to where the phone's zone is, as Basel does to
 * France. A phone there changes its zone on every crossing, so one answer is
 * enough. Not in Saudi Arabia: from Kuwait or Bahrain the way may lead to Makkah.
 * Reads the city list, so it is only worked out when the user answers.
 */
export function isZoneNearby(location: UserLocation, phoneZone: string): boolean {
  const country = countryOfZone(phoneZone);
  if (country === 'SA') return false;
  const near = nearestCity(
    location.latitude,
    location.longitude,
    (zone) => presentName(zone) === presentName(phoneZone),
  );
  if (!near || near.km > COMMUTE_KM) return false;
  // Hanoi itself is on Asia/Bangkok in the list, which does not bring Thailand near.
  return near.city.countryCode !== location.countryCode || country === location.countryCode;
}

/**
 * "City, Country" in the interface language, with the region between them where the
 * country has another city of that name. Reads only the saved location, not the city list.
 */
export function placeLabel(location: UserLocation, language: Language): string {
  // A position away from any city is named by its coordinates. They are written anew,
  // since an earlier version saved them in Arabic without the marks signedNumber adds.
  if (
    location.source === 'device' &&
    location.cityId === null &&
    location.displayName.includes('°')
  ) {
    return coordinatesLabel(location.latitude, location.longitude, language);
  }
  return language === 'ar' && location.displayNameAr
    ? location.displayNameAr
    : location.displayName;
}
