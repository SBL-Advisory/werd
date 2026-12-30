import type { Language } from '@/state/settings-types';

import { searchKey } from './search-key';

/**
 * One row: id, English name, Arabic name or '', search key, lat, lon, country, zone index,
 * population and, only where another city of the country has the same name, region index.
 */
type CityRow = [number, string, string, string, number, number, string, number, number, number?];

type CityData = {
  source: string;
  zones: string[];
  countries: Record<string, [string, string]>;
  regions: [string, string][];
  cities: CityRow[];
};

export type City = {
  id: number;
  nameEn: string;
  nameAr: string;
  latitude: number;
  longitude: number;
  countryCode: string;
  timeZone: string;
  population: number;
  /** English and Arabic names of the region, only for a city that shares its name with another in the country. */
  region: readonly [string, string] | null;
};

let data: CityData | null = null;
let byId: Map<number, CityRow> | null = null;
let joinedKeys: string[] | null = null;

// The list is about 2.6 MB, so it is read on first use rather than at start-up.
function load(): CityData {
  if (!data) {
    data = require('./data/cities.json') as CityData;
  }
  return data;
}

function toCity(row: CityRow): City {
  const { zones, regions } = load();
  return {
    id: row[0],
    nameEn: row[1],
    nameAr: row[2],
    latitude: row[4],
    longitude: row[5],
    countryCode: row[6],
    timeZone: zones[row[7]] ?? 'UTC',
    population: row[8],
    region: row[9] === undefined ? null : (regions[row[9]] ?? null),
  };
}

export function findCity(id: number): City | null {
  if (!byId) byId = new Map(load().cities.map((row) => [row[0], row]));
  const row = byId.get(id);
  return row ? toCity(row) : null;
}

export function cityName(city: City, language: Language): string {
  return language === 'ar' && city.nameAr !== '' ? city.nameAr : city.nameEn;
}

export function countryName(code: string, language: Language): string {
  const names = load().countries[code];
  return names ? names[language === 'ar' ? 1 : 0] : code;
}

/**
 * What tells a city from others of the same name: its country, after its region where
 * the country has another city of that name.
 */
export function cityArea(city: City, language: Language): string {
  const country = countryName(city.countryCode, language);
  if (!city.region) return country;
  return language === 'ar' ? `${city.region[1]}، ${country}` : `${city.region[0]}, ${country}`;
}

const EARTH_RADIUS_KM = 6371;

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** The nearest city, or the nearest of those in the zones that `inZone` accepts. */
export function nearestCity(
  latitude: number,
  longitude: number,
  inZone: (timeZone: string) => boolean = () => true,
): { city: City; km: number } | null {
  const accepted = load().zones.map(inZone);
  let best: CityRow | null = null;
  let bestKm = Infinity;
  for (const row of load().cities) {
    if (!accepted[row[7]]) continue;
    const km = distanceKm(latitude, longitude, row[4], row[5]);
    if (km < bestKm) {
      best = row;
      bestKm = km;
    }
  }
  return best ? { city: toCity(best), km: bestKm } : null;
}

/**
 * Rows whose search key, or the one given for them, contains every word. A whole name
 * comes before one that only starts with the words, and both before a match elsewhere.
 * Names after an empty one in the key are spellings that are only searched for, and
 * come after the names proper.
 */
function matchingRows(words: string[], limit: number, keys?: readonly string[]): CityRow[] {
  const first = words[0] ?? '';
  const text = words.join(' ');
  const starts = (name: string) => name.startsWith(first) && words.every((w) => name.includes(w));
  const whole: [CityRow[], CityRow[]] = [[], []];
  const started: [CityRow[], CityRow[]] = [[], []];
  const others: CityRow[] = [];
  let index = -1;
  for (const row of load().cities) {
    index += 1;
    const key = keys?.[index] ?? row[3];
    if (!words.every((w) => key.includes(w))) continue;
    // Once the list is full, only a city of exactly this name can still change it.
    const full = started[0].length >= limit;
    if (full && !(key.includes(text) && `|${key}|`.includes(`|${text}|`))) continue;
    const names = key.split('|');
    const proper = names.indexOf('') === -1 ? names.length : names.indexOf('');
    const same = names.indexOf(text);
    const start = names.findIndex(starts);
    if (same !== -1) whole[same < proper ? 0 : 1].push(row);
    else if (start !== -1) started[start < proper ? 0 : 1].push(row);
    else others.push(row);
  }
  return [...whole, ...started, others].flat().slice(0, limit);
}

/**
 * Cities whose English or Arabic names start with, or contain, every word typed: first
 * those of exactly that name, and within each group the larger places first.
 * When nothing matches, the spaces are left out of both sides, and so is an article
 * typed in Latin letters: "أمدرمان" finds "أم درمان", and "El Zagazig" finds "Zagazig".
 */
export function searchCities(query: string, limit = 40): City[] {
  const words = searchKey(query).split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const found = matchingRows(words, limit);
  if (found.length > 0) return found.map(toCity);
  joinedKeys ??= load().cities.map(({ 3: key }) =>
    key.includes(' ') ? key.replaceAll(' ', '') : key,
  );
  const article = words.length > 1 && (words[0] === 'al' || words[0] === 'el');
  const together = words.slice(article ? 1 : 0).join('');
  return matchingRows([together], limit, joinedKeys).map(toCity);
}
