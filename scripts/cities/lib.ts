/**
 * Turns GeoNames cities15000, alternateNamesV2 and admin1CodesASCII into the bundled
 * offline city list.
 * Country names come from CLDR through Node's Intl.DisplayNames: Hermes has
 * no DisplayNames, so they are bundled.
 */
import { searchKey } from '../../src/features/location/search-key';

import { REVIEWED_NAMES, WIKIDATA_NAMES } from './arabic-names';
import { ENGLISH_NAMES, EXCLUDED_IDS, POSITIONS, ZONES } from './corrections';
import { REGION_NAMES_AR } from './region-names';
import { SEARCH_NAMES } from './search-names';

// Historical, abandoned, destroyed or sub-city places are not offered.
const EXCLUDED_FEATURES = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW', 'PPLCH']);

// Where the untagged alternate names of GeoNames join the search key, and Arabic names are filled in.
const ARAB_COUNTRIES = new Set(
  'AE BH DJ DZ EG EH IQ JO KM KW LB LY MA MR OM PS QA SA SD SO SY TN YE'.split(' '),
);

/**
 * One row: id, English name, Arabic name or '', search key, lat, lon, country, zone index,
 * population and, only where another city of the country has the same name, region index.
 */
export type CityRow = [
  id: number,
  nameEn: string,
  nameAr: string,
  key: string,
  latitude: number,
  longitude: number,
  country: string,
  zone: number,
  population: number,
  region?: number,
];

export type CityData = {
  source: string;
  zones: string[];
  countries: Record<string, [string, string]>;
  /** English and Arabic names. */
  regions: [string, string][];
  cities: CityRow[];
};

export type NameCandidate = { name: string; preferred: boolean; short: boolean };
export type Alternates = Map<number, { ar: NameCandidate[]; en: NameCandidate[] }>;

const HAS_ARABIC = /[\u0621-\u064a]/;
const OTHER_SCRIPT = /(?!\p{Script=Arabic})[\p{L}\p{M}]/u;

/**
 * An Arabic name as the app shows it: without vowel marks, invisible direction marks
 * or a region after a comma, and with Arabic instead of look-alike Persian or
 * presentation letters. Empty when it is not in Arabic letters: GeoNames tags some
 * transliterations "ar".
 */
export function cleanArabicName(name: string): string {
  const clean = name
    .normalize('NFKC')
    .replace(/[\u064b-\u065f\u0670\u0640\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\u0671/g, '\u0627') // alef wasla
    .replace(/\u0672/g, '\u0623') // alef with a wavy hamza
    .replace(/\u06a9/g, '\u0643') // Persian kaf
    .replace(/\u06cc/g, '\u064a') // Persian ya
    .replace(/\s+/g, ' ')
    .replace(/\s*[,\u060c].*$/, '') // "دايتون، أوهايو"
    .trim();
  return HAS_ARABIC.test(clean) && !OTHER_SCRIPT.test(clean) ? clean : '';
}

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
  const given = (f[3] ?? '').trim();
  const name = language === 'ar' ? cleanArabicName(given) : given;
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
  /** GeoNames admin1 code with its country, such as "US.OH". */
  region: string;
  /** Names in any language and script, untagged. Used only to find the place. */
  otherNames: string[];
};

export function parseCities(text: string): Place[] {
  const places: Place[] = [];
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    const f = line.replace(/\r$/, '').split('\t');
    if (f.length < 19) throw new Error(`Unexpected GeoNames row: ${line.slice(0, 80)}`);
    if (EXCLUDED_FEATURES.has(f[7] ?? '')) continue;
    const id = Number(f[0]);
    const zone = ZONES[id] ?? f[17] ?? '';
    if (zone === '' || EXCLUDED_IDS.has(id)) continue;
    const [lat, lon] = POSITIONS[id] ?? [Number(f[4]), Number(f[5])];
    const country = f[8] ?? '';
    const listed = f[1] ?? '';
    const corrected = ENGLISH_NAMES[id];
    places.push({
      id,
      name: corrected ?? listed,
      ascii: corrected ?? f[2] ?? '',
      lat: Number(lat.toFixed(4)),
      lon: Number(lon.toFixed(4)),
      country,
      zone,
      population: Number(f[14] || 0),
      region: `${country}.${f[10] ?? ''}`,
      otherNames: ARAB_COUNTRIES.has(country)
        ? (f[3] ?? '').split(',').filter((name) => !corrected || name !== listed)
        : [],
    });
  }
  return places;
}

/** Every id in the tables kept by hand must name a city of the list, or a typing mistake would go unseen. */
export function checkTables(places: Place[]): void {
  const known = new Set(places.map((p) => p.id));
  const tables = {
    REVIEWED_NAMES,
    WIKIDATA_NAMES,
    SEARCH_NAMES,
    ENGLISH_NAMES,
    POSITIONS,
    ZONES,
  };
  for (const [table, entries] of Object.entries(tables)) {
    const unknown = Object.keys(entries).filter((id) => !known.has(Number(id)));
    if (unknown.length > 0) throw new Error(`${table} has unknown ids: ${unknown.join(', ')}`);
  }
}

export type Region = { id: number; name: string };

/** Reads admin1CodesASCII rows: code, name, ASCII name, geonameid. */
export function parseRegions(text: string): Map<string, Region> {
  const regions = new Map<string, Region>();
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    const [code = '', name = '', , id] = line.replace(/\r$/, '').split('\t');
    if (!Number(id)) throw new Error(`Unexpected GeoNames region: ${line.slice(0, 80)}`);
    regions.set(code, { id: Number(id), name });
  }
  return regions;
}

// "ولاية تكساس" and "محافظة طهران": the kind of region adds nothing beside a city.
const REGION_KIND =
  /^(ولاية|محافظة|مقاطعة|إقليم|اقليم|إدارة|منطقة|شعبية|أوبلاست|أوبليس) | أوبلاست$/;

function regionNames(code: string, region: Region, alternates: Alternates): [string, string] {
  const ar = pickName(alternates.get(region.id)?.ar ?? []).replace(REGION_KIND, '');
  return [region.name, REGION_NAMES_AR[code] ?? (ar || region.name)];
}

// A Latin or an Arabic name, not one in another alphabet, which the key would garble.
const LATIN_OR_ARABIC = /^(?:[\p{Script=Latin}\p{M}\d\s'`‘’ʻʼʿʾ.-]+|[\u0621-\u064a\s]+)$/u;

/**
 * The names folded for searching, separated by "|". After an empty name come those
 * that rank lower: spellings that are only searched for.
 */
function searchKeys(names: string[], spellings: string[]): string {
  const fold = (list: string[]) => list.map(searchKey).filter((key) => key !== '');
  const main = new Set(fold(names));
  const more = new Set(fold(spellings).filter((key) => !main.has(key)));
  return [...main, ...(more.size > 0 ? ['', ...more] : [])].join('|');
}

export function buildCities(
  places: Place[],
  alternates: Alternates,
  regionsByCode: Map<string, Region>,
  sourceNote: string,
): CityData {
  // Largest first: search results and ties then favour the better-known place.
  const sorted = [...places].sort((a, b) => b.population - a.population || a.id - b.id);
  const zones = [...new Set(sorted.map((p) => p.zone))].sort();
  const zoneIndex = new Map(zones.map((zone, index) => [zone, index]));

  const named = sorted.map((place) => {
    const names = alternates.get(place.id) ?? { ar: [], en: [] };
    const en = ENGLISH_NAMES[place.id] ?? (pickName(names.en) || place.name);
    const ar = REVIEWED_NAMES[place.id] ?? (pickName(names.ar) || WIKIDATA_NAMES[place.id] || '');
    const key = searchKeys(
      [
        en,
        place.name,
        place.ascii,
        ...names.en.map((n) => n.name),
        ar,
        ...names.ar.map((n) => n.name),
      ],
      [
        ...(SEARCH_NAMES[place.id] ?? []),
        ...place.otherNames.filter((name) => name.length > 1 && LATIN_OR_ARABIC.test(name)),
      ],
    );
    // What the app shows without a region, in each language.
    const labels = [`en|${en}|${place.country}`, `ar|${ar || en}|${place.country}`];
    return { place, en, ar, key, labels };
  });
  const uses = new Map<string, number>();
  for (const label of named.flatMap((n) => n.labels)) uses.set(label, (uses.get(label) ?? 0) + 1);

  const regions: CityData['regions'] = [];
  const regionIndex = new Map<string, number>();
  const indexOfRegion = (code: string): number | undefined => {
    const region = regionsByCode.get(code);
    if (!region) return undefined;
    if (!regionIndex.has(code)) {
      regionIndex.set(code, regions.length);
      regions.push(regionNames(code, region, alternates));
    }
    return regionIndex.get(code);
  };
  const cities: CityRow[] = named.map(({ place, en, ar, key, labels }) => {
    const row: CityRow = [
      place.id,
      en,
      ar,
      key,
      place.lat,
      place.lon,
      place.country,
      zoneIndex.get(place.zone) ?? -1,
      place.population,
    ];
    const shared = labels.some((label) => (uses.get(label) ?? 0) > 1);
    const region = shared ? indexOfRegion(place.region) : undefined;
    if (region !== undefined) row.push(region);
    return row;
  });

  const enNames = new Intl.DisplayNames(['en'], { type: 'region' });
  const arNames = new Intl.DisplayNames(['ar'], { type: 'region' });
  const countries: CityData['countries'] = {};
  for (const code of [...new Set(cities.map((c) => c[6]))].sort()) {
    countries[code] = [enNames.of(code) ?? code, arNames.of(code) ?? code];
  }
  return { source: sourceNote, zones, countries, regions, cities };
}

/** One city per line keeps diffs readable when the list is rebuilt. */
export function serializeCities(data: CityData): string {
  return [
    '{',
    `"source":${JSON.stringify(data.source)},`,
    `"zones":${JSON.stringify(data.zones)},`,
    `"countries":${JSON.stringify(data.countries)},`,
    `"regions":${JSON.stringify(data.regions)},`,
    '"cities":[',
    data.cities.map((c) => JSON.stringify(c)).join(',\n'),
    ']}',
    '',
  ].join('\n');
}
