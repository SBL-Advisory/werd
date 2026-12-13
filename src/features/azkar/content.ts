import type { AzkarBundle } from './domain/schema';

let bundle: AzkarBundle | null = null;

/**
 * The Azkar content, loaded on first use. The bundle is generated from the
 * private sources by `npm run content:build` (or a text-free placeholder by
 * `npm run content:placeholder`) and validated against its schema there.
 */
export function azkarBundle(): AzkarBundle {
  // The file is generated and kept out of git, so it is required, not imported.
  bundle ??= require('../../content/generated/azkar-bundle.json') as AzkarBundle;
  return bundle;
}
