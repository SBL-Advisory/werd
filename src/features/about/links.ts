/** Where the About screen's links go. They open in the browser. */
export const PRIVACY_POLICY_URL = 'https://github.com/SBL-Advisory/werd/blob/main/docs/PRIVACY.md';
export const SOURCE_CODE_URL = 'https://github.com/SBL-Advisory/werd';

/** The content and code Werd uses, with the credit each asks for and a link to it. */
export const SOURCES = [
  { key: 'dorar', url: 'https://dorar.net/azkar' },
  { key: 'hisn', url: 'https://sunnah.com/hisn' },
  { key: 'tanzil', url: 'https://tanzil.net' },
  { key: 'geonames', url: 'https://www.geonames.org' },
  { key: 'cldr', url: 'https://cldr.unicode.org' },
  { key: 'adhan', url: 'https://github.com/batoulapps/adhan-js' },
  { key: 'wmm', url: 'https://www.ncei.noaa.gov/products/world-magnetic-model' },
] as const;
