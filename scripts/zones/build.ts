/**
 * Builds the table of time zone names from the tz database: the country of each
 * zone, and the zone behind each older name.
 *
 *   1. Download zone.tab, backward and version from https://data.iana.org/time-zones/tzdb/
 *   2. npm run zones:build -- --from=/path/of/the/folder
 *   3. Read the diff.
 *
 * `backward` also links zones that once were a country's own to a neighbour's, such
 * as Asia/Kuwait to Asia/Riyadh. Those are not other names of one zone, and zone.tab,
 * which lists a zone for every country, tells them apart.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OUTPUT = resolve('src/features/location/data/zones.json');

const from = process.argv.find((a) => a.startsWith('--from='))?.slice('--from='.length);
if (!from) throw new Error('Pass --from=<folder>');
const read = (name: string) => readFileSync(join(from, name), 'utf8');

const countries: Record<string, string[]> = {};
const listed = new Set<string>();
for (const line of read('zone.tab').split('\n')) {
  if (line === '' || line.startsWith('#')) continue;
  const [country, , zone] = line.split('\t');
  if (!country || !zone) throw new Error(`Not a line of zone.tab: ${line}`);
  (countries[country] ??= []).push(zone);
  listed.add(zone);
}

const targets = new Map<string, string>();
for (const line of read('backward').split('\n')) {
  // "Link TARGET NAME", with "#= TARGET1" where NAME first meant another zone.
  const [, target, name, first] = /^Link\s+(\S+)\s+(\S+)(?:\s+#=\s+(\S+))?/.exec(line) ?? [];
  if (target && name && !listed.has(name)) targets.set(name, first ?? target);
}

const links: Record<string, string> = {};
for (const name of [...targets.keys()].sort()) {
  let zone = name;
  while (targets.has(zone)) zone = targets.get(zone) as string;
  links[name] = zone;
}

const source = `tz database ${read('version').trim()} (https://www.iana.org/time-zones), public domain`;
const rows = (table: Record<string, unknown>) =>
  Object.entries(table)
    .map(([key, value]) => `    ${JSON.stringify(key)}: ${JSON.stringify(value)}`)
    .join(',\n');
writeFileSync(
  OUTPUT,
  `{\n  "source": ${JSON.stringify(source)},\n  "countries": {\n${rows(countries)}\n  },\n  "links": {\n${rows(links)}\n  }\n}\n`,
);
console.log(`${listed.size} zones, ${targets.size} older names -> ${OUTPUT}`);
