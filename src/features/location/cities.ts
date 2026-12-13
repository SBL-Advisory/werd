import type { Language } from '@/state/settings-types';

import { searchKey } from './search-key';

/** One row: id, English name, Arabic name or '', search key, lat, lon, country, zone index, population. */
type CityRow = [number, string, string, string, number, number, string, number, number];

type CityData = {
  source: string;
  zones: string[];
  countries: Record<string, [string, string]>;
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
};

let data: CityData | null = null;
let byId: Map<number, CityRow> | null = null;

// The list is about 2.5 MB, so it is read on first use rather than at start-up.
function load(): CityData {
  if (!data) {
    data = require('./data/cities.json') as CityData;
  }
  return data;
}

function toCity(row: CityRow): City {
  const { zones } = load();
  return {
    id: row[0],
    nameEn: row[1],
    nameAr: row[2],
    latitude: row[4],
    longitude: row[5],
    countryCode: row[6],
    timeZone: zones[row[7]] ?? 'UTC',
    population: row[8],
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

const EARTH_RADIUS_KM = 6371;

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function nearestCity(
  latitude: number,
  longitude: number,
): { city: City; km: number } | null {
  let best: CityRow | null = null;
  let bestKm = Infinity;
  for (const row of load().cities) {
    const km = distanceKm(latitude, longitude, row[4], row[5]);
    if (km < bestKm) {
      best = row;
      bestKm = km;
    }
  }
  return best ? { city: toCity(best), km: bestKm } : null;
}

/**
 * Cities whose English or Arabic names start with, or contain, every word typed.
 * Names that start with the query come first; within each group, larger places first.
 */
export function searchCities(query: string, limit = 40): City[] {
  const words = searchKey(query).split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const starts: CityRow[] = [];
  const contains: CityRow[] = [];
  for (const row of load().cities) {
    const key = row[3];
    if (!words.every((w) => key.includes(w))) continue;
    const first = words[0] ?? '';
    const startsWith = key.split('|').some((name) => name.startsWith(first));
    if (startsWith) starts.push(row);
    else contains.push(row);
    if (starts.length >= limit) break;
  }
  return [...starts, ...contains].slice(0, limit).map(toCity);
}
