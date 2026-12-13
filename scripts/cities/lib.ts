/**
 * Turns GeoNames cities15000 and alternateNamesV2 into the bundled offline city list.
 * Country names come from CLDR through Node's Intl.DisplayNames: Hermes has
 * no DisplayNames, so they are bundled.
 */
import { searchKey } from '../../src/features/location/search-key';

// Historical, abandoned, destroyed or sub-city places are not offered.
const EXCLUDED_FEATURES = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW', 'PPLCH']);

/** One row: id, English name, Arabic name or '', search key, lat, lon, country, zone index, population. */
export type CityRow = [number, string, string, string, number, number, string, number, number];

export type CityData = {
  source: string;
  zones: string[];
  countries: Record<string, [string, string]>;
  cities: CityRow[];
};

export type NameCandidate = { name: string; preferred: boolean; short: boolean };
export type Alternates = Map<number, { ar: NameCandidate[]; en: NameCandidate[] }>;

/**
 * Reads alternateNamesV2 rows (tab separated: id, geonameid, language, name,
 * isPreferred, isShort, isColloquial, isHistoric, from, to). Keeps Arabic and
 * English names of the given places that are neither colloquial nor historic.
 */
export function addAlternate(alternates: Alternates, line: string, ids: Set<number>): void {
  const f = line.split('\t');
  const language = f[2];
  if (language !== 'ar' && language !== 'en') return;
  const id = Number(f[1]);
  if (!ids.has(id)) return;
  if (f[6] === '1' || f[7] === '1' || (f[9] ?? '').trim() !== '') return;
  const name = (f[3] ?? '').trim();
  if (name === '' || name.includes('(')) return;
  const entry = alternates.get(id) ?? { ar: [], en: [] };
  entry[language].push({ name, preferred: f[4] === '1', short: f[5] === '1' });
  alternates.set(id, entry);
}

/** The preferred name, then the short one; otherwise the first listed. */
export function pickName(candidates: NameCandidate[]): string {
  let best: NameCandidate | undefined;
  let bestScore = -1;
  for (const c of candidates) {
    const score = (c.preferred ? 2 : 0) + (c.short ? 1 : 0);
    if (score > bestScore) {
      best = c;
      bestScore = score;
    }
  }
  return best?.name ?? '';
}

type Place = {
  id: number;
  name: string;
  ascii: string;
  lat: number;
  lon: number;
  country: string;
  zone: string;
  population: number;
};

export function parseCities(text: string): Place[] {
  const places: Place[] = [];
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    const f = line.replace(/\r$/, '').split('\t');
    if (f.length < 19) throw new Error(`Unexpected GeoNames row: ${line.slice(0, 80)}`);
    if (EXCLUDED_FEATURES.has(f[7] ?? '')) continue;
    const zone = f[17] ?? '';
    if (zone === '') continue;
    places.push({
      id: Number(f[0]),
      name: f[1] ?? '',
      ascii: f[2] ?? '',
      lat: Number(Number(f[4]).toFixed(4)),
      lon: Number(Number(f[5]).toFixed(4)),
      country: f[8] ?? '',
      zone,
      population: Number(f[14] || 0),
    });
  }
  return places;
}

export function buildCities(places: Place[], alternates: Alternates, sourceNote: string): CityData {
  // Largest first: search results and ties then favour the better-known place.
  const sorted = [...places].sort((a, b) => b.population - a.population || a.id - b.id);
  const zones = [...new Set(sorted.map((p) => p.zone))].sort();
  const zoneIndex = new Map(zones.map((zone, index) => [zone, index]));
  const cities: CityRow[] = sorted.map((p) => {
    const names = alternates.get(p.id) ?? { ar: [], en: [] };
    const en = pickName(names.en) || p.name;
    const ar = pickName(names.ar);
    const keys = new Set(
      [en, p.name, p.ascii, ...names.en.map((n) => n.name), ...names.ar.map((n) => n.name)]
        .map(searchKey)
        .filter((k) => k !== ''),
    );
    return [
      p.id,
      en,
      ar,
      [...keys].join('|'),
      p.lat,
      p.lon,
      p.country,
      zoneIndex.get(p.zone) ?? -1,
      p.population,
    ];
  });

  const enNames = new Intl.DisplayNames(['en'], { type: 'region' });
  const arNames = new Intl.DisplayNames(['ar'], { type: 'region' });
  const countries: CityData['countries'] = {};
  for (const code of [...new Set(cities.map((c) => c[6]))].sort()) {
    countries[code] = [enNames.of(code) ?? code, arNames.of(code) ?? code];
  }
  return { source: sourceNote, zones, countries, cities };
}

/** One city per line keeps diffs readable when the list is rebuilt. */
export function serializeCities(data: CityData): string {
  return [
    '{',
    `"source":${JSON.stringify(data.source)},`,
    `"zones":${JSON.stringify(data.zones)},`,
    `"countries":${JSON.stringify(data.countries)},`,
    '"cities":[',
    data.cities.map((c) => JSON.stringify(c)).join(',\n'),
    ']}',
    '',
  ].join('\n');
}
