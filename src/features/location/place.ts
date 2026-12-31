import { isValidTimeZone, utcOffsetMinutes } from '@/features/prayer/domain/zoned-date';
import { signedNumber } from '@/i18n/numbers';
import type { Language, UserLocation } from '@/state/settings-types';

import { cityArea, cityName, nearestCity, type City } from './cities';

/**
 * Within this distance a device position takes the nearest city's name and time
 * zone. Farther out (at sea, in remote areas) it keeps the phone's time zone,
 * which the network sets for where the phone is.
 */
export const NEAREST_CITY_KM = 150;

/**
 * Older names of renamed zones. A phone whose time zone data predates the
 * rename does not know the new name, and formatting with it would throw.
 */
const ZONE_ALIASES: Record<string, string> = {
  'Europe/Kyiv': 'Europe/Kiev',
  'Asia/Yangon': 'Asia/Rangoon',
  'America/Nuuk': 'America/Godthab',
  'Asia/Kolkata': 'Asia/Calcutta',
  'Asia/Ho_Chi_Minh': 'Asia/Saigon',
  'Asia/Kathmandu': 'Asia/Katmandu',
  'Pacific/Kanton': 'Pacific/Enderbury',
  'Atlantic/Faroe': 'Atlantic/Faeroe',
};

/** The zone if this phone knows it, else its older name, else the fallback. */
export function usableTimeZone(zone: string, fallback: string): string {
  if (isValidTimeZone(zone)) return zone;
  const alias = ZONE_ALIASES[zone];
  return alias && isValidTimeZone(alias) ? alias : fallback;
}

function isUnsetZone(zone: string): boolean {
  return zone === 'UTC' || zone === 'GMT' || zone.startsWith('Etc/');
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
 * Names a device position after the nearest city and takes that city's zone,
 * but only when the city's clock agrees with the phone's. Near a border the
 * nearest city can be in the next country and an hour apart; the phone's
 * network-set zone is then the better guide, and the position keeps its
 * coordinates as its name.
 */
export function locationAtPosition(
  latitude: number,
  longitude: number,
  deviceTimeZone: string,
  now = new Date(),
): UserLocation {
  const near = nearestCity(latitude, longitude);
  const city = near && near.km <= NEAREST_CITY_KM ? near.city : null;
  const cityZone = city ? usableTimeZone(city.timeZone, deviceTimeZone) : deviceTimeZone;
  const sameClock =
    isUnsetZone(deviceTimeZone) ||
    utcOffsetMinutes(now, cityZone) === utcOffsetMinutes(now, deviceTimeZone);
  const base = { latitude, longitude, source: 'device' as const };
  if (city && sameClock) return { ...base, ...namedAfter(city), timeZone: cityZone };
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
    source: 'manual',
  };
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
