/**
 * Builds the bundled offline city list from GeoNames.
 *
 *   1. Download and unzip, from https://download.geonames.org/export/dump/ :
 *      cities15000.zip, alternateNamesV2.zip and admin1CodesASCII.txt
 *   2. npm run cities:build -- --cities=/path/cities15000.txt --alternates=/path/alternateNamesV2.txt \
 *        --regions=/path/admin1CodesASCII.txt
 *   3. Read the diff: GeoNames is edited by anyone, and mistakes go in corrections.ts.
 *
 * GeoNames data is licensed CC BY 4.0 (credited in the app and in docs/THIRD_PARTY.md).
 */
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';

import {
  addAlternate,
  buildCities,
  checkTables,
  parseCities,
  parseRegions,
  serializeCities,
  type Alternates,
} from './lib';

const OUTPUT = resolve('src/features/location/data/cities.json');

function arg(name: string): string {
  const found = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (!found) throw new Error(`Pass --${name}=<path>`);
  return found.slice(name.length + 3);
}

async function main() {
  const places = parseCities(readFileSync(arg('cities'), 'utf8'));
  checkTables(places);
  const regions = parseRegions(readFileSync(arg('regions'), 'utf8'));
  const ids = new Set([...places.map((p) => p.id), ...[...regions.values()].map((r) => r.id)]);
  const alternates: Alternates = new Map();
  const lines = createInterface({
    input: createReadStream(arg('alternates'), 'utf8'),
    crlfDelay: Infinity,
  });
  for await (const line of lines) addAlternate(alternates, line, ids);

  const data = buildCities(
    places,
    alternates,
    regions,
    'GeoNames cities15000, alternateNamesV2 and admin1CodesASCII (https://www.geonames.org), CC BY 4.0, with changes. Some Arabic names from Wikidata, CC0. Country names from CLDR.',
  );
  writeFileSync(OUTPUT, serializeCities(data));
  const withArabic = data.cities.filter((c) => c[2] !== '').length;
  console.log(
    `${data.cities.length} cities (${withArabic} with an Arabic name), ${data.zones.length} zones -> ${OUTPUT}`,
  );
}

void main();
