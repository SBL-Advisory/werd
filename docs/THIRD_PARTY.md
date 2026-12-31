# Third-party data and code

The license texts of the libraries in the app (npm packages, Android libraries and the C++ code inside React Native) are in `src/features/about/licenses.json`, collected by `npm run licenses:build` and shown in the app under About. This file lists data and files that are copied into this repository or bundled into the app.

| What | Where | Source | License |
|---|---|---|---|
| City and region names, positions, populations and time zones | `src/features/location/data/cities.json`, built by `npm run cities:build` | [GeoNames](https://www.geonames.org/) `cities15000`, `alternateNamesV2` and `admin1CodesASCII`, with the corrections kept in `scripts/cities/` | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credited in the app under Settings and in city search |
| Arabic names of about 360 cities and 80 regions that GeoNames has no Arabic name for | Same file, from `scripts/cities/arabic-names.ts` and `scripts/cities/region-names.ts` | [Wikidata](https://www.wikidata.org/) labels, matched by GeoNames id | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), no credit required |
| Country names in Arabic and English | Same file | Unicode CLDR, read through Node's `Intl.DisplayNames` at build time | [Unicode License v3](https://www.unicode.org/license.txt) |
| Country of each time zone, and older zone names | `src/features/location/data/zones.json`, built by `npm run zones:build` | [IANA time zone database](https://www.iana.org/time-zones) 2026f, files `zone.tab` and `backward` | Public domain |
| Prayer time test fixtures | `__tests__/fixtures/adhan-times/` | [adhan-js](https://github.com/batoulapps/adhan-js) v4.4.6, published timetables collected by the project | MIT, Copyright (c) 2016 Batoul Apps. See the folder's README |
| Quran text | `content-public/quran/` | [Tanzil](https://tanzil.net/) | CC BY 3.0, verbatim only. The notice is kept with the files; see `CONTENT_SOURCES.md` |
| Fonts: Amiri (azkar text), Readex Pro (interface), Reem Kufi (titles and large figures) | Embedded in the app at build time from the `@expo-google-fonts` packages named in `app.config.ts` | [Amiri](https://github.com/aliftype/amiri), [Readex Pro](https://github.com/ThomasJockin/readexpro), [Reem Kufi](https://github.com/aliftype/reem-kufi) | [SIL Open Font License 1.1](https://openfontlicense.org). Each font file carries its copyright and license notice, and each package its `LICENSE_FONT` |

The committed city list was built from the GeoNames files of 2026-12-30, and the Wikidata labels were read the same day with the query in `scripts/cities/arabic-names.ts`. GeoNames only offers its latest files, so a rebuild also brings in what changed since. Write the new date here. The list is rebuilt with:

```bash
npm run cities:build -- --cities=path/to/cities15000.txt --alternates=path/to/alternateNamesV2.txt --regions=path/to/admin1CodesASCII.txt
```
