# Third-party data and code

Libraries installed through npm carry their own licenses in `node_modules`. This file lists data and files that are copied into this repository or bundled into the app.

| What | Where | Source | License |
|---|---|---|---|
| City names, positions, populations and time zones | `src/features/location/data/cities.json`, built by `npm run cities:build` | [GeoNames](https://www.geonames.org/) `cities15000` and `alternateNamesV2` | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credited in the app under Settings and in city search |
| Country names in Arabic and English | Same file | Unicode CLDR, read through Node's `Intl.DisplayNames` at build time | [Unicode License v3](https://www.unicode.org/license.txt) |
| Prayer time test fixtures | `__tests__/fixtures/adhan-times/` | [adhan-js](https://github.com/batoulapps/adhan-js) v4.4.6, published timetables collected by the project | MIT, Copyright (c) 2016 Batoul Apps. See the folder's README |
| Quran text | `content-public/quran/` | [Tanzil](https://tanzil.net/) | CC BY 3.0, verbatim only. The notice is kept with the files; see `CONTENT_SOURCES.md` |
| Fonts: Amiri (azkar text), Readex Pro (interface), Reem Kufi (titles and large figures) | Embedded in the app at build time from the `@expo-google-fonts` packages named in `app.config.ts` | [Amiri](https://github.com/aliftype/amiri), [Readex Pro](https://github.com/ThomasJockin/readexpro), [Reem Kufi](https://github.com/aliftype/reem-kufi) | [SIL Open Font License 1.1](https://openfontlicense.org). Each font file carries its copyright and license notice, and each package its `LICENSE_FONT` |

The city list is rebuilt from the GeoNames files with:

```bash
npm run cities:build -- --cities=path/to/cities15000.txt --alternates=path/to/alternateNamesV2.txt
```
