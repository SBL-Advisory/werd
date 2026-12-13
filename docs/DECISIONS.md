# Decisions

Each entry: the decision, why, and what would change it. Newest first within each section.

## Product

| Decision | Why |
|---|---|
| Name **Werd / ورد**, Android package `com.sbladvisory.werd` | Owner's choice. The package ID is permanent after the first Google Play upload |
| Android first, code kept iOS-ready | No Apple hardware; platform calls stay behind adapters |
| Free: no ads, purchases, accounts, analytics or backend | Spec and owner's decision |
| Production builds have no internet permission | The app provably cannot upload location. Cost: no over-the-air updates, everything is bundled |
| Reminders can be anchored to Fajr and Asr, not only to a clock time | Clock-time reminders drift against prayer times through the year |
| Time-aware home card | Suggests the fitting list for the moment. Never hides or blocks a list; windows are adjustable |
| My Werd: favorites become an ordered personal daily list | What the app's name means |
| Store title `ورد: أذكار ومواقيت الصلاة` / `Werd: Azkar & Prayer Times` | Search words in the title. Check for name clashes before release |

## Design

| Decision | Why |
|---|---|
| Direction **A, Rosette**: emerald and gold, Amiri for Azkar text, Noto Kufi Arabic for the interface | Owner's choice of three mocked directions (see `design/`). The mark carries both meanings of ورد, a rose and a daily portion, and holds up at 16 px |
| Layout uses start/end properties only | Arabic RTL and English LTR are both first-class |

## Content

| Decision | Why |
|---|---|
| Sources: Dorar azkar encyclopedia and Hisn al-Muslim (via sunnah.com). Nothing is written or recalled by the developer or assistant | Spec section 8 and owner's decision |
| Source files live in the private repo `SBL-Advisory/werd-content`, never in this public repo, until permission is recorded | This repo is public, and permission to redistribute is not yet recorded |
| Where both sources have a zikr, Dorar's Arabic is shown; Hisn supplies English where complete; both references are kept | Dorar's text is cleaner (full vowel marks, separate evening wording); Hisn has the English |
| From Dorar, azkar with their evidence only; explanatory chapters later | Scope |
| Where Dorar names a zikr as weak or not authentic, it is left out of the default daily lists, stays in the library with both sources' references, and can be added to My Werd | Scholars differ. A cautious product default, not a ruling |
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
| Stacked pull requests, run without stopping after the design pick | Owner's instruction for this project |
