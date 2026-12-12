// npm run content:import - verifies and parses both sources, prints their shape.
import { loadDorar, loadHisn } from './lib/sources';
import { contentDir } from './lib/paths';

const hisn = loadHisn();
const dorar = loadDorar();
const chapters = new Set(hisn.rows.map((r) => r.chapter));

console.log(`Content folder: ${contentDir()}`);
console.log(
  `Hisn:  ${hisn.rows.length} items in ${chapters.size} chapters (sha256 ${hisn.sha256.slice(0, 12)})`,
);
console.log(
  `Dorar: ${dorar.rows.length} rows on ${new Set(dorar.rows.map((r) => r.pageId)).size} pages (sha256 ${dorar.sha256.slice(0, 12)})`,
);
