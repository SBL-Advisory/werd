# Werd (ورد)

A daily portion of remembrance and worship. A free, offline, Arabic-first app for Android and iPhone, for prayer times, daily Azkar and the Qibla. No ads, accounts, tracking or backend.

Status: in development. See [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md).

- Product spec: [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md)
- Decisions: [docs/DECISIONS.md](docs/DECISIONS.md)
- Content sources and what may be committed: [docs/CONTENT_SOURCES.md](docs/CONTENT_SOURCES.md)
- Design: [docs/design/](docs/design/)

## Develop

Werd is an Expo app (SDK 58, React Native New Architecture, Expo Router). It uses native modules, so it runs as a development build, not in Expo Go.

Requirements: Node 24 (see `.nvmrc`), JDK 17, and the Android SDK with an emulator or a phone with USB debugging.

```bash
npm ci                 # install exact locked versions
npm run android        # build the development app and run it on the emulator or phone
npm start              # start Metro for an installed development build
```

Checks, also run in CI on every pull request:

```bash
npm run check          # all of the below
npm run typecheck      # TypeScript, strict
npm run lint           # ESLint, including the start/end-only layout rule
npm run format:check   # Prettier
npm test               # Jest
npm run check:no-content   # fails if private content files are tracked
```

Add packages with `npx expo install <package>` so versions match the SDK. The `android/` and `ios/` folders are generated and never committed.

Production builds remove the internet permission. The app config reads `EAS_BUILD_PROFILE`: when it is `production`, `android.permission.INTERNET` is blocked from the merged manifest.

Cloud builds use EAS (project `werd`, account `sbl-advisory`; profiles in `eas.json`):

- `npx eas-cli@latest build -p android --profile preview` makes an installable APK for testing. It keeps the internet permission and skips the release gate.
- `npx eas-cli@latest build -p android --profile production` makes the Play app bundle. It needs signed-off content, and EAS sets the version code and holds the upload key.

### iOS

There is no Mac in this project: EAS builds and signs the iOS app in the cloud, and it is tested from TestFlight on an iPhone. The iOS app is for iPhone only. The first time, EAS asks for the Apple ID (with its two-factor code) and creates the certificate, the provisioning profile and the App Store Connect key itself.

```bash
npx eas-cli@latest build -p ios --profile production   # the App Store build; needs signed-off content, like Android
npx eas-cli@latest submit -p ios --latest              # uploads it to App Store Connect, then to TestFlight
```

`submit` uploads to the Werd app in App Store Connect, named by its Apple ID in `eas.json` (`submit.production.ios.ascAppId`). EAS raises the iOS build number on each production build, as it does the Play version code. The iOS app has no home screen widgets yet.

### Versions and the changelog

The version name (such as `1.2.3`) is set only in `package.json`; `app.config.ts` reads it, and the About screen shows it with the build number. The Play version code is kept by EAS and raised on every production build, so it never needs a hand edit.

Every pull request adds a line under `Unreleased` in [CHANGELOG.md](CHANGELOG.md). Before a production build for Play:

```bash
npm run version:bump -- patch   # or minor, major: updates package.json, package-lock.json and CHANGELOG.md
```

Commit the bump through a pull request, build from `main`, and paste the version's changelog notes into the Play release notes. After the build, tag the commit it was made from (`git tag v<version> && git push origin v<version>`).

### Content

The Azkar come from private sources in the `SBL-Advisory/werd-content` repository (see [docs/CONTENT_SOURCES.md](docs/CONTENT_SOURCES.md)). With it cloned next to this repo, or `WERD_CONTENT_DIR` pointing to it:

```bash
npm run content:import         # verify the sources' hashes and print their shape
npm run content:build          # build the bundle and the review report
npm run content:release-check  # fails unless the review is signed off and nothing new is open
```

Without access, `npm run content:placeholder` writes a bundle with placeholder text so the app still runs.

### City list

The offline city list is committed, built from GeoNames data. To rebuild it, download `cities15000.zip`, `alternateNamesV2.zip` and `admin1CodesASCII.txt` from https://download.geonames.org/export/dump/, unzip them and run:

```bash
npm run cities:build -- --cities=path/to/cities15000.txt --alternates=path/to/alternateNamesV2.txt --regions=path/to/admin1CodesASCII.txt
```

Then read the diff of `src/features/location/data/cities.json`: anyone can edit GeoNames, and a new row can have a wrong population or position. Those go in `scripts/cities/corrections.ts`, Arabic names that are missing or wrong in `scripts/cities/arabic-names.ts`, and other spellings people type in `scripts/cities/search-names.ts`. The build stops when one of these tables names a city that is no longer in the list.

Third-party data and its licenses are listed in [docs/THIRD_PARTY.md](docs/THIRD_PARTY.md).

### Windows

The native build can exceed Windows' 260-character path limit in CMake 3.22's ninja. Enable long paths in Windows, install CMake 3.31 or newer from the Android SDK Manager, and point `cmake.dir` in `android/local.properties` at it.

## License

Code is MIT licensed. Religious texts are not part of this repository.
