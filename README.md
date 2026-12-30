# Werd (ورد)

A daily portion of remembrance and worship. A free, offline, Arabic-first app for Android and iPhone, for prayer times, daily Azkar and the Qibla. No ads, accounts, tracking or backend.

Status: version 1 is out as production builds for Google Play and TestFlight, and is being worked on. [CHANGELOG.md](CHANGELOG.md) says what each version changed, and [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) what is done and what is next.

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
npm test               # Jest, as on Android; *-test.ios.ts files run as on an iPhone
npm run check:no-content   # fails if private content is tracked, by file name or by text
```

CI runs the tests in two time zones, one east and one west of UTC, because a date read in the phone's zone by mistake shows only in some.

A pushed commit is public for good, so run the private content check before each push too. This installs the git hook that does it, once per clone, for all its worktrees:

```bash
npm run hooks:enable
```

The hook checks every version of every file in the commits the remote does not have yet, their messages, and the messages of annotated tags. It runs the check of the branch that is checked out: on a branch from before the check it only warns that nothing was checked. It does not see `git push --no-verify`, other clones, edits on GitHub's website, or the text of issues and pull requests.

When a pull request changes `modules/`, the app config or the dependencies, CI also compiles the Kotlin modules, runs their unit tests, and compares the release build's permissions with the list in `scripts/release/check-permissions.ts`. The same by hand (`gradlew.bat` on Windows):

```bash
npm run content:placeholder   # Gradle bundles the JavaScript too; leaves a real bundle in place
npx expo prebuild -p android --no-install
cd android && ./gradlew :werd-widgets:testDebugUnitTest :werd-sounds:testDebugUnitTest :app:processReleaseMainManifest
cd .. && npm run check:permissions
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

Commit the bump through a pull request. Then, on `main`, rebuild the Azkar bundle and check its sign-off, because the build sends the bundle that is on this computer:

```bash
npm run content:release-check
```

If it says the content is not signed off, follow [Signing off](docs/CONTENT_SOURCES.md#signing-off): only the owner does that. A production build refuses a bundle that is not signed off or is older than the decisions in the checkout. When the check passes, build, and paste the version's changelog notes into the Play release notes. Release it to internal testing first: install that build from Play, start it and open the five tabs, then promote it. R8 can remove code that only a release build misses, so no test or development build shows such a crash. After the build, tag the commit it was made from. `npx eas-cli@latest build:list` names that commit for each build:

```bash
git tag v<version> <commit> && git push origin v<version>
```

Only versions that were built have a tag: a version number that was raised but never built, as 1.1.8 and 1.1.9 were, has none.

### Content

The Azkar come from private sources in the `SBL-Advisory/werd-content` repository (see [docs/CONTENT_SOURCES.md](docs/CONTENT_SOURCES.md)). With it cloned next to this repo, or `WERD_CONTENT_DIR` pointing to it:

```bash
npm run content:import         # verify the sources' hashes and print their shape
npm run content:build          # build the bundle and the review report
npm run content:release-check  # builds, and fails unless the owner signed off exactly this content
```

Without access, `npm run content:placeholder` writes a bundle with placeholder text so the app still runs.

### City list

The offline city list is committed, built from GeoNames data. To rebuild it, download `cities15000.zip`, `alternateNamesV2.zip` and `admin1CodesASCII.txt` from https://download.geonames.org/export/dump/, unzip them and run:

```bash
npm run cities:build -- --cities=path/to/cities15000.txt --alternates=path/to/alternateNamesV2.txt --regions=path/to/admin1CodesASCII.txt
```

Then read the diff of `src/features/location/data/cities.json`: anyone can edit GeoNames, and a new row can have a wrong population or position. Those go in `scripts/cities/corrections.ts`, Arabic names that are missing or wrong in `scripts/cities/arabic-names.ts`, and other spellings people type in `scripts/cities/search-names.ts`. The build stops when one of these tables names a city that is no longer in the list.

The table of time zone names, `src/features/location/data/zones.json`, is built from `zone.tab`, `backward` and `version` of https://data.iana.org/time-zones/tzdb/ with `npm run zones:build -- --from=path/to/folder`.

### Licenses

Third-party data and its licenses are listed in [docs/THIRD_PARTY.md](docs/THIRD_PARTY.md). The license texts of the libraries in the app are shown from its About screen. After adding, updating or removing a dependency, collect them again (this needs the internet and takes about a minute) and commit the result:

```bash
npm run licenses:build
```

### Windows

The native build can exceed Windows' 260-character path limit in CMake 3.22's ninja. Enable long paths in Windows, install CMake 3.31 or newer from the Android SDK Manager, and point `cmake.dir` in `android/local.properties` at it.

## License

Code is MIT licensed. Religious texts are not part of this repository.
