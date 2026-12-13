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
| No reverse geocoding; a bundled city list names places offline | Platform geocoders send coordinates to a network service |
| SQLite with plain versioned SQL migrations | Spec; migrations testable in Node |
| Notifications: exact timing is the recommended path, with an idle-tolerant fallback and a daily background top-up | Android defers ordinary alarms while idle, and Fajr comes after a night of idling. `USE_EXACT_ALARM` is not declared |
| Stacked pull requests, run without stopping after the design pick | Owner's instruction for this project |
