# Werd (ورد) - Implementation plan

**Status:** approved plan, revision 3 (2026-12-12). Design direction A (Rosette) chosen.
**Product spec:** [PRODUCT_SPEC.md](PRODUCT_SPEC.md). **Decisions and reasons:** [DECISIONS.md](DECISIONS.md). **Content rules:** [CONTENT_SOURCES.md](CONTENT_SOURCES.md).

Werd is a free, offline, Arabic-first Android app for prayer times, daily Azkar and the Qibla. No backend, accounts, ads or analytics. This plan follows the spec's scope and milestone order, except where the content audit or platform research showed the spec cannot be followed as written. Those changes are listed in DECISIONS.md.

## How the work runs

- Each step below is one GitHub issue, one branch named `<issue#>-<slug>` and one pull request.
- Pull requests are **stacked**: each branch starts from the previous step's branch, and each pull request targets it. The first targets `main`.
- Every change gets a code review before it is committed. The assistant never merges and never force-pushes. A fix to a lower pull request is merged upward, never rebased.
- Merge bottom-up with "Create a merge commit", not squash, so the stack stays clean.
- Work does not stop for device-only checks (recorded as pending in the pull request), permission replies, or content sign-off (development builds show unsigned content behind a banner and the release gate stays shut).

## Steps

| Step | Scope | Size |
|---|---|---|
| 1 | Plan, decisions, content rules, design files | S |
| 2 | M0: Expo scaffold, tooling, CI, tab shell | M |
| 3 | Content pipeline: import, classify, match, merge, validate, report | L |
| 4 | M1: design system (direction A), onboarding, RTL, SQLite, settings | M |
| 5 | M2: prayer times | L |
| 6 | M3: notifications | L |
| 7 | M4: Azkar, My Werd, time-aware home | L |
| 8 | M5: Qibla | M |
| 9 | M6: home screen widgets | L |
| 10 | M7: quality and release preparation | L |
| 11 | Calendar screen and the date on the prayer widgets | M |
| 12 | Green and ivory theme | M |
| 13 | Widgets and launcher icon in green and ivory | S |
| 14 | Widget redesign, widget colours and background transparency | L |
| 15 | iOS and the App Store | L |
| 16 | Subha design, a Settings tab and swiping between tabs | L |

Notifications come before Azkar: they carry the most technical risk, and the content needs time for permission and sign-off.

### Step 2 - Foundation (M0)
- [x] Expo (current stable SDK), TypeScript strict, Expo Router, pinned exact versions
- [x] `app.config.ts`: name Werd / ورد, Android package `com.sbladvisory.werd`, internet permission blocked in production builds
- [x] ESLint (including a rule against left/right layout properties), Prettier, Jest with `jest-expo`
- [x] Tab shell: Home, Prayer, Azkar, Qibla
- [x] GitHub Actions: typecheck, lint, test
- [x] README with exact setup and build commands
- [ ] Spikes, each producing real adapter code, moved into the milestone that uses them: S4 Arabic fonts in M1, S1 time zones and Hijri dates on Hermes in M2, S2 notifications on a device in M3, S3 compass heading in M5

### Step 3 - Content pipeline
- [x] Import Hisn (268 items) and Dorar (921 rows) from `WERD_CONTENT_DIR` (default `../werd-content`)
- [x] Classify Dorar rows: wording, heading, evidence-only, explanatory
- [x] Match and merge: one stored copy per zikr, placed in every list it belongs to
- [x] Annotations: character ranges over the untouched source text, each with a hash of the text it was made against
- [x] Quran verses taken verbatim from the Tanzil text by surah and ayah
- [x] Dispute proposals only where Dorar names a zikr as weak or not authentic, each confirmed by the owner. At sign-off the owner confirmed all 45 and those azkar were removed from the app
- [x] `content:import`, `content:build` (match, merge, validate, report), `content:release-check`, `content:placeholder`
- [x] Review report written to the private content repo

### Step 4 - Design system and onboarding (M1)
- [x] Theme tokens from direction A, light and dark; fonts Amiri (Azkar text) and Noto Kufi Arabic (interface)
- [x] App icon, adaptive icon and splash from the Rosette mark
- [x] i18n (Arabic default, English), RTL/LTR with reload on language change, safe-area insets
- [x] SQLite with versioned migrations and migration tests
- [x] Onboarding: language, location, calculation method (the notifications step is added in M3, with the notifications themselves)
- [x] Settings persistence

### Step 5 - Prayer times (M2)
- [x] `PrayerCalculationProvider` over `adhan`, dates built in the location's time zone
- [x] Bundled city list for manual location and offline place names (no reverse geocoding)
- [x] Device location flow with denial handling and no repeated prompts
- [x] Daily schedule, next prayer, countdown recomputed on foreground and date change
- [x] Hijri date with a -2 to +2 day adjustment
- [x] Fixtures from published timetables, high latitude, midnight and daylight-saving cases
- [x] Spike S1 on Hermes: `Intl` time zones, daylight saving and the Umm al-Qura calendar work; `Intl.DisplayNames` and `RelativeTimeFormat` are missing, so country names are built in at build time and durations are formatted by hand
- [ ] When `adhan` next releases, update it with its fixtures together (upstream commit c780553 moves some Asr times by one minute)

### Step 6 - Notifications (M3)
- [x] Permission education, exact-timing request with idle-tolerant fallback
- [x] Notifications step in onboarding
- [x] Per-prayer preferences and offsets; Azkar reminders anchored to Fajr and Asr or to a clock time
- [x] Deterministic IDs, reconciliation on launch, foreground and settings change; daily background top-up
- [x] Reliability screen and test notification
- [x] Device tests in idle mode, recorded in the M3 pull request (emulator on Android 16; a Samsung tablet on Android 16)
- [x] Spike S2: without exact-alarm access Android gives each alert a delivery window of up to an hour; with it, alerts fire on the minute in forced deep idle
- [ ] A notification that fires while the app is open but its JavaScript has not loaded is dropped by `expo-notifications` (seen with a stalled development bundle). Check how long that window is in a release build
- [ ] Run the background top-up in a fresh process on a device; WorkManager re-registers its job on each start, which defeats a forced run from adb

### Step 7 - Azkar, My Werd, home (M4)
- [x] Collections: Waking, Morning and evening (one list, as both sources give it), After prayer, Sleep, plus the full library
- [x] Reader and counter, progress, reset, favorites, text size, copy and share with reference
- [x] My Werd: an ordered personal daily list with its own progress
- [x] Time-aware home card that suggests the fitting list and never hides any
- [x] Unreviewed-content banner in development builds, release gate in the app config (a production build fails without a signed-off bundle)
- [ ] Open, for the content review: whether to split Morning and Evening into two lists with Dorar's evening wording shown in the evening
- [ ] Open, for the content review: English section names for the library (titles are Dorar's Arabic in both languages for now)

### Step 8 - Qibla (M5)
- [x] Bearing calculation with independent fixtures (a vector method in the tests)
- [x] Heading adapter, smoothing, accuracy and calibration states, offline declination (World Magnetic Model 2025, checked against NOAA's test values)
- [x] Degrees fallback and interference note
- [x] Spike S3: expo-location's true heading uses the phone's last GPS fix and needs location access, so Werd corrects the magnetic heading itself with the saved place's declination
- [ ] Before 2030: replace the World Magnetic Model 2025 with its successor

### Step 9 - Home screen widgets (M6)
Native Android widgets that work without opening the app, offline, in Arabic and English, light and dark.

- [x] Prayer widget in three sizes:
  - small: the next prayer, its time, a live countdown and the date
  - wide: the five prayers and sunrise in a row with their times, the next one highlighted, the countdown, the date, and a bar showing how far the time between the previous and the next prayer has gone
  - large: the date and place, then each prayer on its own line with its time and "passed", "now" or the time left
- [x] Live countdown: the next prayer counts down, and for 30 minutes after a prayer begins the widget shows the time since it began (for example "Maghrib began 12 min ago"). Minute text with 0-9 digits, redrawn each minute by a non-waking exact alarm; Android's chronometer when exact alarms are not allowed (it uses the phone's own digits). See DECISIONS
- [x] The widget redraws itself with an alarm (each minute, or at each prayer time and midnight with the chronometer), and after a reboot, an app update, a change of time or time zone
- [x] Data: the app writes a week of prayer times, the place, the language and the theme to the widget's storage on launch, on return to the foreground, on any change and from the daily background task, even with notifications off. The widget never calculates or reads the network
- [x] Tapping the widget opens the prayer times. Settings has "Add to home screen"
- [x] Azkar widget in two sizes: the list suggested for the time of day (the home card's rule) and today's progress. The wide size shows the four daily lists, each opening its list in the reader. Counts start again at midnight at the location without the app being opened. Only list names and counts are shown, never azkar text
- [x] Real previews in the launcher's widget list, in Arabic or English: preview layouts with sample content on Android 12 and later, pictures of them before. Both are rebuilt by the scripts in `modules/werd-widgets/scripts`
- [x] Widgets that follow the phone's theme switch to dark and back the moment the phone does (Android 12 and later), not at their next redraw
- [x] Built as a local Expo module in Kotlin (`AppWidgetProvider` and `RemoteViews`), so `android/` stays generated. Its manifest merges by itself: no config plugin needed
- [x] Spike first (S5): local module setup and the chronometer confirmed on the Android 16 emulator. Still to check on Android 13 to 15 and Samsung's launcher, on the tablet
- [x] Unit tests: the snapshot (Jest) and choosing the previous, current and next prayer (Kotlin, `./gradlew :werd-widgets:testDebugUnitTest`)
- [ ] Later, with the iOS app: WidgetKit widgets with the same layouts and a live timer, and lock screen widgets

### Step 10 - Quality and release (M7)
- [x] Accessibility, offline, performance and migration passes
- [x] Offline: in airplane mode a release build opens every tab, the reader, city search and the Qibla compass with no errors
- [x] Performance: on the emulator the first frame shows in about 0.4 s and Home's content in about 1.3 s from a cold start. A phone downloads one architecture from the app bundle: about 24 MB of native code plus a 6 MB JavaScript bundle. Code shrinking is on
- [x] Migration: database migrations are tested on a new database, on an upgrade that keeps a saved location, on a repeat run, on a failing step (rolled back) and on a database from a newer app (refused). After a content update, favourites, My Werd and progress for azkar the bundle no longer has are skipped, not failed on
- [x] Accessibility: a scan of each screen on the emulator found no control without a label; touch targets raised from 44 to 48 dp. At large system text (checked at 130% and 200%) the tab bar grows and Home's prayer row shrinks to fit instead of wrapping
- [x] Tablet layout: content is a centred column at most 680 dp wide (`contentColumn` in `src/theme/theme.ts`), so phones are unchanged. Checked on the Samsung tablet (800 dp wide)
- [x] Privacy policy in `docs/PRIVACY.md` (Arabic and English); its GitHub link is the policy URL for the store, so no Pages site is needed. An About screen (from Settings) with the privacy summary, the sources and their credits, the version and the code
- [x] App data is left out of Android backups (`allowBackup: false`), as the privacy policy says
- [x] Block the storage permissions too: the generated manifest and expo-file-system declare read and write storage up to Android 12, which Werd never uses. Removed in every build, not only production
- [x] Signing and the build: EAS project `werd` (account sbl-advisory) with `eas.json` profiles. EAS holds the upload key and the version code. The first production AAB (0.1.0, version code 2) has no internet permission
- [x] Store listing, Data safety answers and screenshots (production build, both languages, phone and tablets) drafted in the private content repo, `store/PLAY_CONSOLE_GUIDE.md`
- [ ] In the Play Console (owner): create the app, fill in the listing and App content from the guide, upload the AAB to internal testing
- [x] Closed test: not needed. That rule is for newer personal accounts, and Werd is on an organization account (owner's confirmation, 2026-12-23)
- [ ] In the Play Console (owner): the declaration for precise location, mandatory from 2027-01-27. The answers are in the guide, section 2.13
- [x] Release gate green with content signed off (2026-12-12): `npm run content:release-check` passes

### Step 11 - Calendar and widget date
One pull request from `main` (issue #43), not stacked.

- [x] Calendar screen, opened from the date line on Home and Prayer: a month grid in weeks from Sunday, read by Hijri months (Umm al-Qura with the user's adjustment) or Gregorian months, each day with its number in the other calendar and the other calendar's first days in bold. Previous and next month, back to today, and a link to the Hijri adjustment
- [x] Hijri months found by walking days through `Intl` (`src/features/calendar/domain/month.ts`); checked on Hermes on the emulator
- [x] "Date on the prayer widget" in Settings: Hijri, Gregorian, both (the default) or none, for the small, wide and large prayer widgets. The azkar widgets are unchanged
- [x] Widget previews rebuilt by `make_previews.py`
- [x] Retake the preview pictures for Android 11 and earlier with `capture_previews.py`, in English and Arabic, so the small and wide pictures show the date line

### Step 12 - Green and ivory theme
Issue #45, stacked on Step 11. The owner approved the mock in `docs/design/mock-green-ivory/` on 2026-12-13.

- [x] Two-colour palettes in `src/theme/colors.ts`; the `gold` token is removed and each of its uses has a two-colour answer
- [x] Tab bar flush with the screen, with Werd's own icons (`src/components/tab-icons.tsx`): outline at rest, solid in a pill when selected
- [x] Inset hairline frame on the next-prayer card
- [x] Splash in the new grounds, pictures re-rendered from `assets/brand/splash-*.svg`
- [x] Contrast test over every text pair of both palettes
- [ ] On a device: both modes in Arabic and English, text at 130% and 200%, the tablet layout, TalkBack on the tab bar, no colour flash after the splash

### Step 13 - Widgets and launcher icon in green and ivory
Issue #47, stacked on Step 12.

- [x] Home screen widgets in the new palettes, with no gold: the countdown is in ink and a finished list in the accent
- [x] One progress fill, a mid green, that shows on the light and dark cards and on the light and dark accent
- [x] Widget previews rebuilt by `make_previews.py`, and the pictures for Android 11 and earlier retaken with `capture_previews.py` in English and Arabic
- [x] Launcher icon, adaptive icon and favicon with ivory petals and no gold centre (approved by the owner on 2026-12-13)
- [ ] Store graphics in the private content repo redrawn to match (owner)

### Step 14 - Widget redesign, colours and transparency
One pull request from `main` (issue #49), not stacked. The owner approved the mock in `docs/design/mock-widgets/` on 2026-12-14. This replaces the widget layouts of Step 9; what the widgets know and when they redraw is unchanged.

- [x] Prayer, large: the date and place, one panel for the next prayer (name, time, countdown, progress), then the six times as rows. A tick marks a passed time, a dot the next or current one, a ring a later one. No countdown per row
- [x] Prayer, wide: the next prayer with its time and the countdown in a pill, a six-part bar over the six times where the part of the current prayer time fills until the next time, and the date and place on one line. The six times are shown without AM or PM
- [x] Prayer, small: the next prayer, its time, the countdown over a thin progress bar, and one line for the date and place
- [x] Azkar, wide: a tile per daily list with its own progress bar; the suggested list is the filled tile and a finished list shows a tick
- [x] Azkar, small: a ring with the count inside, above the suggestion's heading
- [x] A short widget drops its least needed line (the date line, then the bar) instead of cutting the bottom one off
- [x] "Widget colour" in Settings: ten colours (Green, the default, Teal, Ocean, Indigo, Plum, Maroon, Terracotta, Bronze, Olive, Slate), each with a light and a dark version, for all widgets at once. The app itself stays green and ivory
- [x] "Background transparency" in Settings: 0% (solid) to 100% (clear) in steps of 5, for all widgets at once. Only the widget's own background fades
- [x] A widget drawn from a snapshot the previous version wrote is green and solid
- [x] Contrast test over every text pair of the ten colours in both modes (`__tests__/m10/widget-appearance-test.ts`)
- [x] Widget previews rebuilt by `make_previews.py`, which now also writes the still pictures of the progress drawings
- [x] Retake the preview pictures for Android 11 and earlier with `capture_previews.py`, in English and Arabic
- [ ] On a device: the five widgets in Arabic and English, light and dark and following the phone, at several transparencies, on Samsung's launcher, and with large system text

### Step 15 - iOS and the App Store
Issue #58, from `main`. The owner has an Apple Developer account, an iPhone, and no Mac: EAS builds and signs in the cloud and TestFlight is the test path. iPhone only, no widgets in the first release.

- [x] iOS app config: iPhone only, no push entitlement, only the when-in-use location prompt (in Arabic too), export compliance, privacy manifest
- [x] Notification settings without Android wording on iOS; the default sound on iOS alerts
- [x] Privacy policy and About screen: an iPhone section, and the device backup
- [ ] Apple setup (owner): accept the agreements in App Store Connect, two-factor authentication on the Apple ID, TestFlight installed on the iPhone
- [ ] First build and upload: `npx eas-cli@latest build -p ios --profile production`, then `npx eas-cli@latest submit -p ios --latest`. The app's Apple ID from App Store Connect is in `eas.json` as `submit.production.ios.ascAppId`
- [ ] TestFlight internal group with the owner; install on the iPhone
- [ ] Device test on the iPhone, in Arabic and English, light and dark:
  - onboarding, with the location prompt in the phone's language, refusing location and choosing a city
  - the language switch reloads and flips the layout
  - fonts: Readex Pro at regular, medium and semibold; Reem Kufi in the titles and large figures; Amiri in the azkar
  - prayer times and the Hijri date match the Android app for the same city; the calendar opens
  - notifications: the prompt, the test notification, a prayer alert with sound on a locked phone, a reminder opening its list, alerts after a restart and after 3 days with the app closed
  - the Qibla compass agrees with the Android phone; the calibration and no-permission states
  - reader, counter, favourites, My Werd, copy and share
  - no widget section in Settings; the version and build on About
  - airplane mode, large text, VoiceOver, the Dynamic Island and home indicator
- [ ] App Store listing from `store/APP_STORE_GUIDE.md` in the private content repo (owner): name, subtitle, description and keywords in both languages, 4+, free, privacy and support URLs, "Data not collected", the content rights answer, iPhone 6.9-inch screenshots, review notes
- [ ] Submit for review with a manual release, release, tag the commit
- [ ] Later: WidgetKit home and lock screen widgets (see Step 9)

### Step 16 - Subha design, a Settings tab and swiping between tabs
Issue #62, from `main`. The owner approved the mock in `docs/design/mock-subha/` on 2026-12-22.

- [x] Porcelain, cobalt and turquoise palettes in `src/theme/colors.ts`, with tokens for the beads and their thread; Reem Kufi and Readex Pro embedded in place of Noto Kufi Arabic
- [x] Tab bar of five beads on a thread (`src/components/bead-tab-bar.tsx`); Settings is the fifth tab and its button left the Home header
- [x] Swiping between the tabs, on Expo Router's top tabs with `react-native-tab-view` and `react-native-pager-view`
- [x] Home: the ring of the day (`src/features/prayer/components/day-ring.tsx`), the list of the moment as the accent card, My Werd and all lists as tiles
- [x] Prayer: the day's times down a thread with now and the next prayer set into it (`prayer-thread.tsx`)
- [x] Azkar: My Werd on top, a row of beads for each list's progress, the list of the moment marked
- [x] Reader: the counter as a string of beads (`bead-counter.tsx`)
- [x] Qibla: the compass as a ring of beads with the Qibla as the turquoise bead
- [x] Settings: language and appearance as pill selectors, rows on a thread, the widget settings on their own screen
- [x] Splash in the new grounds, with the mark recoloured in `assets/brand/splash-*.svg` and the two pictures
- [x] Contrast test over every text pair and every bead that carries meaning; tests for the ring, the thread and the bead rows (`__tests__/m11/`)
- [x] Seen running on an Android emulator (API 36, a release build) on 2026-12-22, in Arabic and English, in light mode: the five tabs, the reader, and the widget and notification settings. A swipe moves one tab in each direction in both languages, the filled bead and the bold label agree after it, a swipe along a row does not open the row, and a scroll up or down, straight or diagonal, stays on its tab
- [x] A swipe that the phone delivers as only one or two movements no longer presses the row under the finger (`src/components/swipe-tap-guard.tsx`). Before it, such a swipe opened the row on the emulator
- [ ] A new development build for the phones: the fonts and the pager are native
- [ ] On a phone: the app in dark mode, the ring on a narrow phone and at large text, labels of close times such as Maghrib and Isha, the bead sliding on a count, the compass turning, TalkBack on the tab bar and the ring, no colour flash after the splash
- [ ] On iOS, in Arabic, after a swipe: the filled bead and the bold label are the same tab (the fill follows the pager's position, the label the selected tab), a diagonal scroll does not change tab, and a swipe along a row does not open it. Seen on Android only
- [ ] iOS: the font family names `Readex Pro` and `Reem Kufi` resolve at each weight
- [x] Owner's request on 2026-12-22: the notifications and the widgets follow the new palette. The launcher icon was not named and stays green
- [x] Notifications tinted in cobalt (`app.config.ts`)
- [x] Widgets: Cobalt, the app's own palette, is the first widget colour and the default, with its progress in turquoise. Green and the nine others stay as choices and draw their progress in their accent
- [x] The wide prayer widget's bar is one line from the previous prayer to the next, as in the small and large widgets
- [x] Widget previews rebuilt by `make_previews.py` in Cobalt, with the one bar
- [x] Retake the preview pictures for Android 11 and earlier with `capture_previews.py`, in English and Arabic (done with #67)
- [x] Seen on the emulator on 2026-12-22: the five widgets in Cobalt, light and dark, with their progress in turquoise and one bar on the wide prayer widget; a colour chosen before the update (Teal, at 70% transparency) kept after it; a prayer alert posted with the cobalt colour
- [ ] Owner's decision: Android 16 shows the launcher icon beside an alert in the shade, not the tinted small icon, so an alert there still reads as green until the launcher icon is redrawn

### A colour for the whole app (#64)

- [x] One colour choice in the Settings tab, for the app, the widgets and the notification icon; the picker left the widget settings
- [x] A colour saved for the widgets becomes the app's (migration 4)
- [x] The contrast test covers all eleven colours in both modes
- [x] Seen on the emulator on 2026-12-22, a release build in Arabic: a widget colour chosen before the update (Teal) colours the app after it; Maroon in light and dark on Settings, Home and Prayer, and on the large prayer widget
- [ ] On a phone: the other colours in light and dark, and a prayer alert in the chosen colour

### One-row prayer widget and sunrise (#67)

- [x] A prayer widget one row high: names and times only, the next or current prayer highlighted, four cells wide and stretching to five
- [x] "Show sunrise" in the widget settings, for the one-row, wide and large prayer widgets; on by default, and for a snapshot an older version wrote
- [x] No minute redraws while the one-row widget is the only prayer widget placed
- [x] The pictures for Android 11 and earlier retaken for all six widgets, in English and Arabic, now in Cobalt
- [x] Seen on the emulator on 2026-12-22, a release build: the one-row widget placed from the app, in Arabic and English, light and dark, and with the system text at 1.3 times; sunrise off in the one-row, wide and large widgets
- [ ] The one-row widget at five columns
- [ ] On a phone: Samsung's launcher, whose rows differ in height

### Notification settings from the Prayer tab (#66)

- [x] While bells are shown, each prayer and the next prayer's card open the notification settings
- [x] A Notifications row on the Prayer tab, with its state: on, off or not allowed
- [x] The settings say that alerts play the phone's default sound, and that sunrise is not a prayer
- [x] Seen on the emulator on 2026-12-22, a release build in Arabic: a row, the card and the new row open the settings; the state for on, off and not allowed; a swipe across a row changes the tab and presses nothing

### Choose the prayer sound (#70)

- [x] Native module `werd-sounds`: the phone's sound picker, the file picker with a copy in `Notifications/Werd`, and a channel for each sound
- [x] One sound for the five prayers and one of its own for any prayer; own files only at the prayer time
- [x] A screen to choose and try a sound, in Arabic and English, on Android 8 and later; own files on Android 10 and later
- [x] A sound that is gone falls back to the phone's default, and the settings say so
- [x] Seen on the emulator (API 36, release builds) on 2026-12-22: a copied 4-minute file played in full with the screen off and the phone forced into deep idle; after a restart, without opening Werd, a phone sound, the default for a moved alert, silence and an own file each came with their real prayer alert, within a second of its time. Dismissing the alert or opening the notification shade stops the sound; leaving the app, or turning the screen off or on, does not
- [x] Also seen there: cancelling both pickers changes nothing; a file that is not audio and one over 20 MB are refused; the copy is deleted once unused; a copy deleted by hand gives the default sound and a message
- [x] Found there: Android 16 quiets an app's alerts that follow each other within seconds, and mutes every app's for about two minutes after a restart. The first is explained beside the test button. The second also mutes a prayer alert, with any sound, when the phone was restarted just before the prayer
- [ ] On a phone: a long azan at a real prayer time after a night locked, Samsung's sound picker, and a phone with aggressive battery saving
- [ ] Azan recordings that come with the app (#51)

### Evidence and references closed by default, and moving on to the next zikr (#74)

- [x] In the reader, the evidence and the references of each zikr start closed, behind two toggles on one line
- [x] Finishing a zikr's count scrolls the list to the next one, unless the reader drags it or touches anything else first (`src/features/azkar/use-scroll-to-next.ts`)
- [x] Tests that render the card, in Arabic and English, and the reader (`__tests__/m12/`)
- [x] Seen on the emulator (API 36, a release build) on 2026-12-30, in Arabic, light mode: both closed when a list opens, each opening and closing on its own without adding a count; the whole sleep list counted through, with the next zikr at the top each time, a drag in the pause that kept the list where it was, and the last zikr staying put
- [ ] On a phone: the two toggles in English, in dark mode and at large text; moving on to the next zikr with TalkBack, and with less motion asked for

### Correct prayer times in Ramadan, in the Arctic and in the far south (#76)

- [x] Umm al-Qura: Isha 120 minutes after Maghrib on the days its calendar gives as Ramadan
- [x] Where `adhan` 4.4.6 overshoots, the app finds the time itself from the sun's altitude (`src/features/prayer/domain/sun-altitude.ts`), until `adhan` releases its fix: Asr past 60 degrees of latitude, and Isha, Fajr and Tehran's Maghrib on nights the sun only just reaches their angle
- [x] The automatic high latitude rule treats the south as the north
- [x] Times without seconds, so a prayer stops being "next" at its minute
- [x] A timetable for Singapore, and the Fajr and Isha angles pinned for the methods without one
- [x] Compared with the old code and with an independent solar calculation for every day of 2026 to 2028, all methods and rules: no change that the points above do not explain, and no night with a wrong Isha left in the bundled cities
- [ ] Sunrise and Maghrib have the same fault on a night or so a year in 34 Arctic cities, 3 to 42 minutes; the night limits of Isha and Fajr depend on them
- [ ] Owner: the printed Umm al-Qura timetable for the evening before 1 Ramadan (90 minutes in the app) and the evening of its last day (120)
- [ ] On a phone, Android and iPhone: Isha on a day in Ramadan with the Umm al-Qura method, with the phone's date moved

### The right method in onboarding, the phone's language and a sturdier start-up (#77)

- [x] Onboarding saves a method only when the reader picks one, or when the city's country is known
- [x] A card on Home and the Prayer tab asks once about a method that does not fit the city's country, for those who already have a guessed one
- [x] The first start follows the phone's language, Arabic when it has neither
- [x] The splash screen gives way only to a drawn screen; an unknown stored value gives way to a default
- [x] Start-up tests through the real root layout (`__tests__/startup/`)
- [ ] On a phone: the splash on a slow phone, the first start on an English and on an Arabic one, the phone's language changed while Werd is open, the look of the card and of the error page
- [ ] The first start on an iPhone, in both languages

### No vowel mark or letter tail cut off (#78)

- [x] `AppText` draws every text whole: unclipped on Android, with an unclipped copy over a selectable text, and in a larger view on iOS
- [x] `SourceText` scales the letters and lines of azkar, verses, evidence and references together with the system's text size
- [x] Tests of both platforms' styles, the hidden copy, the colour that is copied, and the sizes (`__tests__/text/`)
- [x] Seen on the emulator (API 36, a release build) on 2026-12-30, in Arabic: the sleep list whole at 1.0 in light and 2.0 in dark mode, with 113:4 complete; evidence and references open at 1.5; a word selected, with the highlight on it, copied and pasted visibly into another app
- [ ] On a phone: TalkBack reads each text once, long references scroll smoothly, Android 13 or older
- [ ] iPhone: marks whole, nothing moved, buttons beside a text still respond

### Qibla on turned screens, near Makkah and with an unsure compass (#79)

- [x] Native module `werd-heading` (Android): the direction of the top of the screen at any rotation, true north, with the magnetometer's own accuracy
- [x] Near Makkah the bearing starts from the phone's position, never saved; without a good one the direction is called approximate, or left out inside Makkah
- [x] While the compass is unsure, the request to calibrate comes before the direction, on the screen and aloud
- [x] iPads and landscape windows on iOS show the direction in degrees only
- [x] Tests of the position, the screen and the native rotation (`__tests__/m13/`, `HeadingTest`)
- [ ] On a phone: against another compass, the calibration message, a release build
- [ ] A tablet or foldable in all four rotations
- [ ] Near Makkah, or with a mock location: how soon and how well the phone finds its position
- [ ] iPhone: the compass after a magnetic disturbance, a compass that stays at medium accuracy, the position near Makkah
- [ ] iPad: that Werd knows it is on one, held upright and sideways, before the App Store release
- [ ] Owner: publish the changed privacy policy together with the release

### City names and search in Arabic and English (#81)

- [x] The city list rebuilt from the GeoNames files of 2026-12-30, with Arabic names from Wikidata and a reviewed table for Arab countries, and corrections by GeoNames id (`scripts/cities/`)
- [x] Everyday spellings are found, and a city's own name comes before a hidden spelling
- [x] Cities that share a name show their region; the search says that small places are not in the list
- [x] The results stay above the keyboard
- [x] Every capital, the largest Arab cities and each added spelling tested in both languages
- [ ] Owner: skim the names written by hand (`REVIEWED_NAMES` in `scripts/cities/arabic-names.ts`); 28 small cities of Arab countries still have only their English name
- [ ] On a phone: the results above the keyboard on Android and iPhone, right-to-left rows with coordinates, the search on a slow phone

### Android code, time zones and private content checked before a merge (#82)

- [x] A CI job compiles and tests every native module, and compares the permissions of the release manifest with a list
- [x] The tests run in Riyadh's and in Los Angeles's time zone, and as Android; tests for the iPhone are in `*-test.ios.ts(x)`
- [x] The content check looks for vowelled Arabic and known texts, also in what is pushed, and never prints them
- [x] Typecheck covers the route types, and the layout lint rule catches conditional values
- [ ] Owner: run `npm run hooks:enable` once in the clone, for the check before each push
- [ ] Owner: once this is in `main`, require `test-west-of-utc` and `android` there as well as `check`

### Widgets correct and readable (#80)

- [x] Text sizes in the widgets are worked out from the room there is, with the phone's text size and bold text
- [x] Redraws use alarms that Battery Saver lets through and that never hold back a prayer alert
- [x] Turning off exact alarms is noticed without opening the app, and the alerts are set again as inexact ones
- [x] Kotlin tests for the alarm plan and for the fit of the texts
- [ ] Owner: confirm that small widgets switch to dark text from 30% transparency in light mode; over a dark wallpaper it reads worse
- [ ] Phone: a whole day in Battery Saver, a turned home screen, a launcher of another maker

### Steppers, switches and messages (#87)

- [x] Every tap on plus and minus counts and shows at once; saves run one after another and a failed one puts the number back
- [x] Labels and buttons keep their room at 320 to 411 dp and text sizes up to 200%, worked out with the app's fonts
- [x] One helper for messages and one for failed saves; ESLint refuses the old ways
- [x] Off switches and colour swatches have 3:1 contrast in every colour and mode
- [ ] Phone: TalkBack on the steppers, and the switches in dark mode

### Thirty days of prayer alerts (#83)

- [x] Alerts and prayer widgets are planned 30 days ahead: up to 300 alerts on Android, the soonest 64 on iPhone
- [x] The whole plan is set again once per process, so alerts the system dropped come back
- [x] A change stops a running sync, and alerts are always set soonest first
- [x] Old alerts are cleared after a day, so Android's limit of shown notifications is never reached
- [x] A test fails when the app targets Android 17 while Expo's background task still asks for a network
- [ ] Phone: how long a change takes with every alert on, on a slow phone
- [ ] iPhone: alerts during a Focus, once the build has the Time Sensitive capability
- Step 15 also checks alerts after a restart, and with Werd closed for longer than the planned days. On iPhone these are about 12 with the five prayers and 7 with every alert on. Take Expo's own fix for the network condition (PR #56088) when it is released; no native module of our own

### Azkar counts for each round (#84)

- [x] Counts belong to a round: morning, evening, each prayer, one night for sleep. The round is fixed when the reader opens
- [x] Home, the Azkar tab, the reader, the widget and the reminders use the same rounds
- [x] Migration 5 keeps favorites, My Werd and half-read lists of the released version
- [x] The rounds are simulated over a year in Makkah, Cairo, London, Oslo and Tromso, with every high latitude rule
- [ ] Owner: confirm when each round begins and ends, in `docs/DECISIONS.md`
- [ ] Phone: update from 1.1.9 with real counts, the widget changing at Asr, a tapped reminder

### The phone's clock, the ring and the calendar (#86)

- [x] Times follow the phone's 12 or 24-hour clock in the app, alerts, reminders and widgets, also when the setting changes
- [x] Names and times around the ring never overlap: every day of 2026 in northern cities, on small phones, with every high latitude rule
- [x] The calendar shows the prayer times of a pressed day, and the Hijri date is adjusted there
- [x] Signs, degrees and percentages stay on the right side of their number in Arabic
- [ ] Phone: 24-hour clock in an alert and a widget, TalkBack on the ring, the ring in Oslo in June

### Noticing a journey, and clearer location steps (#85)

- [x] When the phone's time zone changes to another place, Home, Prayer and Qibla ask whether the saved place is still right. Nothing changes by itself
- [x] Checked on every day of 2027 for the common journeys to Makkah and back, and for people who have not moved
- [x] Qibla says from which place its direction is while the phone's zone and the saved place disagree
- [x] The phone's own clock can be used for the saved city, in the settings
- [x] Choosing a city stays possible while locating, and a late position never replaces a choice
- [ ] Phone: a real change of zone, the card at large text, TalkBack and VoiceOver

### Counts, sign-off and licenses of the content (#91)

- [x] A number in brackets in the source becomes the zikr's count, from a checked list
- [x] The sign-off covers everything that ships: text, counts, lists, sources and what was left out. A production build refuses a bundle that is older or edited by hand
- [x] The review report starts with what the owner has to decide
- [x] No English text in the bundle, as it is not shown
- [x] The licenses of the shipped libraries are in the app, made by `npm run licenses:build`
- [ ] Owner: read section 0 and "To decide" of the report, decide, and sign off again. Until then no production build is made
- [ ] Phone: the licenses screen in Arabic, and the counters of 33 and 100

### App shell, updates and React Compiler (#90)

- [x] The app is named ورد on phones in Arabic
- [x] The chosen theme also holds for dialogs and Android's navigation bar
- [x] React Compiler is on in the app and in the tests: a count in the reader renders less than half as much
- [x] Expo packages updated within SDK 58, and three unused native libraries left out of the app
- [x] Android no longer offers a language setting for Werd that changed nothing
- [ ] Phone: the theme on a phone with three buttons, a release build on each platform with every screen opened
- [ ] iPhone: the name, the back titles, the tab beads in Arabic, dialogs in the chosen theme

### Reading azkar without losing the place or a count (#89)

- [x] Extra taps after a finished count do not count the next zikr, and any other touch keeps the list in place
- [x] The last count can be taken back, one at a time, and the list goes to the zikr it was taken from
- [x] A list that was started opens at the first zikr left. The screen stays on while reading
- [x] Removing from My Werd and Favorites asks first, and empty lists lead to the library
- [x] Long lists draw only what is near the screen
- [ ] Phone: vibration, the screen staying on, opening speed, TalkBack and VoiceOver in the reader and the My Werd editor

### Alert settings that say what will really happen (#88)

- [x] Settings, Home and Prayer read the phone's own state: permission, categories, exact timing, location
- [x] The sound list opens on the chosen sound, and the user's own file is recognized in it and kept
- [x] On Android 12, an alert whose sound can no longer be read still comes, with the default sound
- [x] Reminder times go past midnight, onto the right day
- [x] The test alert plays the chosen sound
- [ ] Phone: Android 12, the update from 1.1.7, the sound lists of Samsung and Pixel, TalkBack

### Every screen opened by a test, and the documents (#92)

- [x] One test opens every screen, in both languages, as on Android and as on iPhone. It reads the routes from the folder, so a new screen is opened too
- [x] The documents no longer ask for a closed test, and say what the privacy policy, the precise location declaration, tags and permission letters need
- [ ] Owner: send the three permission letters, and the precise location declaration by 2027-01-27

### The chosen option stays rounded (#110)

- [x] An option chosen in Settings is a rounded pill at once, and a test keeps its view there before it is chosen

## Verification

- Typecheck, lint and tests pass locally and in CI on every pull request.
- `git ls-files` shows no source CSV and no generated religious text in this repository.
- Content tests: no duplicate wording, no removed weak narration anywhere in the bundle, annotations re-join to the source exactly, every verse byte-identical to the Tanzil file.
- A production build has no `INTERNET` permission and runs in airplane mode.
- Each pull request states which device checks ran and which are pending.

## Not verified yet

- Reuse terms of dorar.net, sunnah.com and Tanzil come from search summaries. Each is confirmed at the point of use.
- That a production build runs without the internet permission must be proven on a device.
