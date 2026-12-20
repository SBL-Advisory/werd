# Decisions

Each entry: the decision, why, and what would change it. Newest first within each section.

## Product

| Decision | Why |
|---|---|
| Name **Werd / ورد**, Android package `com.sbladvisory.werd` | Owner's choice. The package ID is permanent after the first Google Play upload |
| Android first, then iOS on iPhone (2026-12-20). The first iOS release has no home screen widgets | Android went to Google Play first. iOS widgets need WidgetKit in Swift, a separate piece of work; the app hides the widget settings where the native module is missing |
| iOS is built, signed and uploaded by EAS in the cloud, and tested from TestFlight on the owner's iPhone | There is no Mac, so no simulator or Xcode; a release build on real devices is also what Apple reviews |
| Free: no ads, purchases, accounts, analytics or backend | Spec and owner's decision |
| On iOS the app's data stays in the user's own device backup, and the privacy policy and About screen say so | iOS backs up every app's data unless the app marks each file itself. Excluding it needs native code for little gain: the backup belongs to the user and Werd sends nothing |
| Production builds have no internet permission | The app provably cannot upload location. Cost: no over-the-air updates, everything is bundled |
| Reminders can be anchored to Fajr and Asr, not only to a clock time | Clock-time reminders drift against prayer times through the year |
| Time-aware home card | Suggests the fitting list for the moment. Never hides or blocks a list; windows are adjustable |
| My Werd: favorites become an ordered personal daily list | What the app's name means |
| Store title `ورد: أذكار ومواقيت الصلاة` / `Werd: Azkar & Prayer Times` | Search words in the title. Check for name clashes before release |

## Design

| Decision | Why |
|---|---|
| Direction **A, Rosette**, in two colours only: green and ivory. Light mode is ivory with green set into it, dark mode is the inverse. Amiri for Azkar text, Noto Kufi Arabic for the interface | Owner's choice of three mocked directions, then the owner's choice on 2026-12-13 to replace emerald and gold with green and ivory (see `design/`). The mark carries both meanings of ورد, a rose and a daily portion, and holds up at 16 px |
| No gold, and no third colour except red for errors | Gold as text on the light grounds reached only 3.2 to 3.5:1. Every text pair of both palettes is now held at 4.5:1 or more by `__tests__/m9/theme-contrast-test.ts` |
| Tab icons are Werd's own set: the rosette, a dome under a crescent, a ring of prayer beads, the Kaaba. The selected tab is a solid icon in a pill | Owner's choice from the green and ivory mock, in place of the generic house, clock, book and compass |
| Layout uses start/end properties only | Arabic RTL and English LTR are both first-class |
| The home screen widgets can wear one of ten colours (Green, Teal, Ocean, Indigo, Plum, Maroon, Terracotta, Bronze, Olive, Slate). The app itself stays green and ivory | Owner's choice on 2026-12-14, from the mock in `design/mock-widgets/`: a widget sits on the user's wallpaper, so its colour is theirs to match. Each colour is a two-tone pair built like green and ivory (a pale ground with a deep colour set into it, and the inverse in dark), so the two-colour rule holds inside each. Bronze stays in the list by the owner's choice, although it is near the gold removed from the app; unlike that gold, its text pairs pass 4.5:1 |
| The widgets' background can be made clear, from 0% to 100%. Only the widget's own ground fades; text, the next-prayer panel, the highlighted time and the azkar tiles stay solid | Owner's choice on 2026-12-14. A widget that fades as a whole loses its text with its ground |
| Past 50% transparency the small widgets take the card's ground and text colours (ivory and dark text in light mode) | Their ground is the accent with light text on it. Once the ground is mostly clear, light text is lost on a light wallpaper, and the card's text on a faint accent is a pair nobody checked. So ground and text change together, and every widget then reads the same way. At high transparency readability depends on the wallpaper; the user's answer is the app's light or dark mode |
| The large prayer widget shows the countdown once, in the next prayer's panel, and marks each row with a tick, a dot or a ring instead of "passed" or the time left | Owner's choice from the mock: six countdowns repeated the one that matters. The words stay for screen readers, as each mark's description |

## Content

| Decision | Why |
|---|---|
| Sources: Dorar azkar encyclopedia and Hisn al-Muslim (via sunnah.com). Nothing is written or recalled by the developer or assistant | Spec section 8 and owner's decision |
| Source files live in the private repo `SBL-Advisory/werd-content`, never in this public repo, until permission is recorded | This repo is public, and permission to redistribute is not yet recorded |
| Where both sources have a zikr, Dorar's Arabic is shown; Hisn supplies English where complete; both references are kept | Dorar's text is cleaner (full vowel marks, separate evening wording); Hisn has the English |
| From Dorar, azkar with their evidence only; explanatory chapters later | Scope |
| Where Dorar names a zikr as weak or not authentic, it is removed from the app: the daily lists and the library (`src/content/disputed.ts`). Source rows merged with it as the same wording go with it (the 45 confirmed proposals removed 30 stored azkar, among them `dorar-316`, the Dorar row holding the same wording as `hisn-34-2` and `hisn-41-2`) | Owner's decision at sign-off (2026-12-12), replacing the earlier default that kept such azkar in the library |
| The content sign-off records the source hashes and the open review items the owner accepted as they stand (`src/content/sign-off.ts`) | The owner signed off with 313 items open (206 unconfirmed Dorar rows stay out, 72 uncertain matches and 14 near pairs stay separate, 21 reference and verse items stay as shown). A changed source or any new open item voids the sign-off |
| References shown exactly as supplied; no separate grade badge | The app carries references faithfully and does not certify authenticity |
| Quran verses come from the Tanzil text by surah and ayah | A verse error is the most damaging mistake the app could ship |
| Source text is never edited; display uses annotated character ranges over it | Proves by test that the shown text is the source text |
| English stays off until the translation's rights holder is known | Licensing |
| Review is automated fidelity checks plus the owner's sign-off on a flagged-items report | No external reviewer is available |

## Engineering

| Decision | Why |
|---|---|
| Expo development build, TypeScript strict, Expo Router, npm, exact versions | Spec; npm is already installed and avoids pnpm hoisting issues with Expo |
| `adhan` behind `PrayerCalculationProvider`, dates built in the location's time zone | `adhan` reads the device's local date fields |
| Bundled city list: GeoNames cities over 15,000 people, with language-tagged Arabic and English names and country names from CLDR, about 2.5 MB loaded on first use | Offline search in both languages. Untagged GeoNames alternates gave poor Arabic names. Credited in the app (CC BY 4.0) |
| A device position takes the name and time zone of the nearest city within 150 km, but only when that city's clock agrees with the phone's (or the phone is on UTC). Otherwise it keeps the phone's zone and is named by its coordinates | Near a border the nearest city can be in the next country and an hour apart, while the network sets the phone's zone for where it actually is. At sea or in remote areas the phone zone is the only guide |
| A saved location stores its city's names in both languages and its country | Home and Prayer never load the 2.5 MB city list; only search and device location do |
| A city zone the phone does not know is replaced by its older name (Kyiv by Kiev, Yangon by Rangoon and so on), else by the phone's zone | Phones with old time zone data would otherwise fail to format any time |
| The calculation method is suggested from the location's country, falling back to the phone's region; a saved choice is never changed by moving | The authority that matters is the one where the user prays. Silently changing a saved method would move prayer times without warning |
| Polar regions use `adhan`'s "closest day" resolution when the sun does not rise or set | Gives real times from the nearest day that has them instead of no times at all |
| Hijri date from the Umm al-Qura calendar in `Intl`, for the civil day, with a -2 to +2 day adjustment | Available offline on Hermes (spike S1). Local moon sighting differs, hence the adjustment |
| Numbers use Arabic numerals (0-9) in both languages, never Hindi numerals (٠-٩), for times, dates, counts and coordinates. Religious text keeps its source digits | Owner's choice, replacing the approved design's Hindi numerals |
| No reverse geocoding; a bundled city list names places offline | Platform geocoders send coordinates to a network service |
| SQLite with plain versioned SQL migrations | Spec; migrations testable in Node |
| Notifications: exact timing is the recommended path, with an idle-tolerant fallback and a daily background top-up | Android defers ordinary alarms while idle, and Fajr comes after a night of idling. `USE_EXACT_ALARM` is not declared |
| `SCHEDULE_EXACT_ALARM` is declared and asked for after notifications are turned on. If refused, alerts still go out as inexact alarms, which Android may deliver up to an hour late (seen on Android 16 as a one-hour delivery window) | Read in the `expo-notifications` 58 source: a date trigger uses `setExactAndAllowWhileIdle` when exact alarms are allowed and `setAndAllowWhileIdle` otherwise |
| Seven days are scheduled ahead, at most 64 notifications, with IDs such as `prayer:fajr:2026-03-08`. The schedule is reconciled on launch, on return to the app, on any settings change, and by a background task about every 12 hours | One ID per alert and day means scheduling again replaces instead of duplicating. A week covers a phone left alone for days, and stays far under Android's 500-alarm limit |
| Notifications are off until turned on. Once on, the five prayers alert at their time; sunrise and the Azkar reminders stay off until chosen | No permission prompt without a reason the user has seen. Sunrise is not a prayer |
| Azkar reminders follow Fajr (morning), Asr (evening) and Isha (sleep) by a chosen number of minutes, or ring at a clock time in the location's zone | The times of morning and evening azkar are counted from these prayers. A fixed clock time suits people who prefer it |
| The app starts from its own `index.ts`, which defines the background task before Expo Router loads | Android may start the app in the background for the task alone; the task must be defined before anything else runs |
| Morning and evening azkar are one list, as both sources give them, with the source's own morning and evening notes shown in the text | Splitting them needs the evening wording matched item by item, which is a content review decision |
| English translations are kept in the bundle but not shown | The translation's reuse permission has not been answered |
| Azkar progress is per list and per day in the location's zone, kept for seven days. The same zikr counted in two lists counts separately | A day's werd starts fresh; a zikr can belong to more than one list |
| The home card suggests: after-prayer azkar for 20 minutes after each prayer, waking azkar in the 90 minutes before Fajr, morning from Fajr to Dhuhr, evening from Asr to Isha, sleep from Isha until the waking window. Between Dhuhr and Asr it lists the daily lists | A suggestion, not a ruling: every list is always one tap away |
| Tapping a reminder opens its list; the route is read from the notification's ID, not from its data | Alarms already scheduled keep working without being scheduled again |
| A production build fails in `app.config.ts` unless the Azkar bundle exists, is not the placeholder and is signed off | The release gate cannot be skipped by forgetting a CI step |
| Version codes are kept by EAS (`appVersionSource: remote`) and raised on each production build, and EAS holds the upload key for Play App Signing | No version code to bump by hand, and no keystore on a developer machine |
| The version name lives only in `package.json` and is raised with `npm run version:bump`, which also moves the `Unreleased` notes of `CHANGELOG.md` under it. A test fails when the current version has no changelog entry | One place to change the version, and each release on Play has a record of what changed |
| `.easignore` sends the generated Azkar bundle with an EAS build; the source CSVs stay local | EAS uploads by `.gitignore` otherwise, and a cloud build would have no Azkar |
| The reader hides the source's own item numbers ("5-") and copied text leaves them out | They count within the source's sections, so in a merged list they read as gaps and repeats |
| Unused parts of libraries are removed from the Android manifest by a config plugin: expo-location's background location services, Firebase messaging and data transport from expo-notifications, and unused push, install referrer, foreground service and launcher badge permissions | Werd uses neither background location nor push. Fewer permissions and no foreground service declaration on Play |
| The Qibla is the initial great-circle bearing to the Kaaba at 21.422487° N, 39.826206° E | The standard method. A shift of the point by a few metres changes the bearing by far less than the compass can show |
| True north comes from the magnetic heading plus the declination from the bundled World Magnetic Model 2025, at the saved location | Android's own true heading in expo-location needs a fresh GPS fix and location access; a city chosen by hand would get no compass. The model is public domain and works offline until 2030 |
| The compass eases toward each reading on a timer instead of averaging readings | Readings only arrive when the heading moves about 2 degrees, so per-reading averaging stopped short of the true heading when the phone was held still (seen on the emulator) |
| Within 5 degrees of the Qibla the screen says the phone faces it | Phone compasses are rarely better than a few degrees; a tighter target would flicker |
| The iOS app is for iPhone only (`supportsTablet: false`) | Owner's choice on 2026-12-20. An iPad can still install it from the App Store and runs it as an iPhone app, so Apple's review and the listing need no iPad layout or screenshots. iPad support can be added in a later version; once added it cannot be removed |
| The iOS app has no push entitlement (`enableRemoteNotifications: false`) and asks only for location while in use. The plugins' "always", motion and full-accuracy prompts are removed | Werd schedules local notifications only and reads the location only while open. Apple questions prompts an app never shows |
| iOS notifications ask for the default sound in their content; Android leaves the sound to the channel | iOS plays no sound for a local notification unless its content asks for one |
| The notification settings show the exact-timing and battery rows on Android only (`HAS_TIMING_CONTROLS`) | iOS has neither setting and delivers scheduled local notifications on time |
| The app declares in its iOS privacy manifest the required-reason APIs React Native and Expo call, with the reasons Expo's template uses | The libraries ship their own manifests, but Apple does not always read those from static pods |
| Release builds keep the constructors of Room databases with an R8 rule added through `expo-build-properties` | Without it, R8 in full mode strips the constructor WorkManager's database is created with, and a release build crashes at start (seen on the emulator) |
| Home screen widgets (M6) are native Kotlin in a local Expo module (`modules/werd-widgets`), fed by the app with a week of precomputed prayer times | A widget cannot run JavaScript. Expo's own `expo-widgets` draws Android widgets with Compose components that have no chronometer. The module's manifest and resources merge into the app, so no config plugin is needed (spike S5) |
| The widget countdown is minute text ("in 1 h 24 min") redrawn each minute by a non-waking exact alarm, with Android's chronometer as the fallback when exact alarms are not allowed | The chronometer formats digits in the launcher's locale: on a phone set to Arabic it shows Hindi digits (spike S5, emulator), against the 0-9 rule. A non-waking alarm only fires while the screen is on, so the minute redraws cost nothing while the phone sleeps. Without exact alarms a minute alarm may be delayed by up to 10 minutes, so the self-ticking chronometer is used there, and the widget redraws at each prayer and midnight with a 10-minute window alarm |
| For 30 minutes after a prayer begins, the widget shows it as "now" and how long ago it began | As asked, and matches the reference widgets; sunrise is shown but never treated as a prayer |
| The azkar widget gets a week of suggestion windows worked out by the app, not the rule itself | The suggestion only changes at a prayer time, a fixed number of minutes before or after one, or midnight. Working it out at each of those moments in JavaScript keeps one copy of the rule (the home card's), and a test checks the windows against it every 7 minutes for a week. The widget shows only list names and counts, so no religious text reaches the home screen |
| Widget previews are built from the real layouts by a script, and the pictures for Android 11 and earlier are crops of those previews | A preview layout cannot be filled in by code, so it needs its own copy of each layout with sample text. Generating it keeps the two in step; the pictures then match the Android 12+ previews exactly. The sample content is interface text only |
| A screen opened from outside the app (a widget, a notification) opens on top of the tabs | The root stack is anchored on the tabs (`unstable_settings.anchor`), so going back lands in the app instead of leaving it |
| Touch targets are at least 48 dp (`touchTarget` in `src/theme/theme.ts`) | Android's minimum, which Play's pre-launch accessibility report checks. It also clears the 44 pt iOS minimum. Controls that were already taller keep their size |
| A closed test with 12 testers for 14 days precedes the production release | Required by Play for this developer account (owner's confirmation) |
| The calendar finds a Hijri month by walking real days through `Intl`'s Umm al-Qura calendar (the first day is today minus its Hijri day, the length is 30 when day 30 exists), not by a Hijri algorithm of its own. The user's Hijri adjustment shifts the whole grid | One source for every Hijri date in the app, so the grid always agrees with the date lines and the widgets. `formatToParts` with the Umm al-Qura calendar works on Hermes (checked on the emulator) |
| The calendar's weeks start on Sunday | As printed Umm al-Qura calendars do |
| Which date the prayer widgets show is one app setting (Hijri, Gregorian, both or none; both by default), not a choice per widget | Matches how language and theme reach the widgets, needs no native configuration screen, and keeps the large widget as it was by default. With both chosen, the small widget, which has room for one, shows the Hijri date |
| The large widget's date is that of the day its rows show (tomorrow's after Isha); the small and wide widgets show today's | The large widget lists a whole day under its date; the others show only the next prayer |
| The widget colour and the background transparency are two app settings for all widgets, not a choice per widget | Owner's decision on 2026-12-14, and the same reasons as the date setting: no native configuration screen |
| The app sends the widgets the chosen colour as plain colour values for both modes; the widget side holds only green, as the fallback | One copy of the ten colours, in `src/features/widgets/domain/appearance.ts`, where a Jest test holds every text pair at 4.5:1. An older snapshot, or none, is drawn in green and solid |
| Widget shapes, icons and progress drawings are white pictures tinted in code, and the progress bars, the six-part bar and the ring are drawn as small bitmaps whose opacity carries the track and the fill | A widget cannot recolour a shape resource or a progress bar before Android 12, and ten colours in two modes as resources would be dozens of files. One tint per picture also keeps the pair of light and dark colours that lets a widget following the phone change the moment dark mode does |
| The transparency is set with minus and plus buttons in steps of 5%, not a slider | The app has no slider, and adding one means a new native library for one setting. The stepper is already used across Settings, works in both directions of text and is easy to use with a screen reader |
| A short widget drops lines by the height the launcher reports: the small one its date line and then its bar, the wide one its date line, the large one its date header | The layouts are taller than the smallest size a launcher allows. Dropping the least needed line keeps the next prayer and the countdown whole |
| The wide prayer widget shows its six times without AM or PM | Six times share one row: without the suffix the digits can be larger, and the order of the cells says which half of the day. The next prayer's time above them keeps it |
| New snapshot fields (`dateDisplay`, `gregorianShort`, `appearance`) keep the snapshot version and are read with defaults | A widget redrawn after an update, before the app has run, still reads the snapshot the old app wrote instead of asking to open the app |
| Stacked pull requests, run without stopping after the design pick | Owner's instruction for this project |
