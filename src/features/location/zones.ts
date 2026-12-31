type ZoneData = {
  source: string;
  /** The zones of each ISO 3166 country. */
  countries: Record<string, string[]>;
  /** Older names of zones, each with the present one. */
  links: Record<string, string>;
};

/**
 * Zones between which a phone can change without a journey, although they belong
 * to two countries here: the network picks one or the other. In Palestine they are
 * a few days apart when the clocks change.
 */
const NEIGHBOURS = [
  ['Asia/Hebron', 'Asia/Gaza', 'Asia/Jerusalem'],
  ['Africa/Casablanca', 'Africa/El_Aaiun'],
];

let data: ZoneData | null = null;
let countryByZone: Map<string, string> | null = null;

function load(): ZoneData {
  data ??= require('./data/zones.json') as ZoneData;
  return data;
}

/** The present name of a zone, such as Asia/Kolkata for Asia/Calcutta. */
export function presentName(zone: string): string {
  return load().links[zone] ?? zone;
}

/** Every name of the zone, the present one first. */
export function namesOf(zone: string): string[] {
  const present = presentName(zone);
  const older = Object.entries(load().links).filter(([, target]) => target === present);
  return [present, ...older.map(([name]) => name)];
}

/** The ISO 3166 country of a zone. None for UTC and for an offset set by hand, such as Etc/GMT-3. */
export function countryOfZone(zone: string): string | undefined {
  countryByZone ??= new Map(
    Object.entries(load().countries).flatMap(([country, zones]) =>
      zones.map((name) => [name, country] as const),
    ),
  );
  return countryByZone.get(presentName(zone));
}

export function zonesOfCountry(country: string): string[] {
  return load().countries[country] ?? [];
}

/** Whether a phone can go from one of these zones to the other without a journey. */
export function areNeighbours(a: string, b: string): boolean {
  const names = [presentName(a), presentName(b)];
  return NEIGHBOURS.some((zones) => names.every((name) => zones.includes(name)));
}
