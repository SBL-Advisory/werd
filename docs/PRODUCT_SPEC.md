# Azkar Al Muslim (أذكار المسلم)

## Claude Code --- Product Requirements, Architecture & Implementation Specification

**Document status:** Initial implementation specification\
**Product:** Azkar Al Muslim\
**Working name:** أذكار المسلم\
**Business model:** Free\
**Primary experience:** Arabic-first, with English support\
**Architecture:** Offline-first, local-first, no backend in the initial
release\
**Implementation baseline:** React Native + Expo Development Build +
TypeScript + SQLite

------------------------------------------------------------------------

# 1. Mission and product vision

Build a polished, trustworthy Islamic companion application that helps
Muslims:

1.  Know accurate local prayer times.
2.  Prepare for prayer through reliable reminders.
3.  Read and track authentic daily Azkar.
4.  Find the Qibla direction.
5.  Build consistent remembrance habits without requiring an account or
    internet connection.

The app must feel calm, respectful, fast, accessible, and easy to use.
Avoid clutter, unnecessary gamification, intrusive advertising, and
unverified religious content.

## Product principles

-   **Religious accuracy first:** Quranic text, Hadith wording,
    references, and counts must be sourced and reviewed.
-   **Offline-first:** Core functionality must work without network
    access.
-   **Privacy-first:** Location stays on-device by default. No account
    or analytics requirement.
-   **User control:** Prayer calculation method, Asr method,
    notifications, language, and display preferences are configurable.
-   **Accessible:** Arabic RTL and English LTR must both be first-class
    experiences.
-   **Reliable notifications:** Scheduling must account for timezone
    changes, daylight saving time, device reboot, and OS restrictions.
-   **Free:** No paid subscription or locked core functionality.

# 2. Scope and release strategy

## MVP --- required

### Prayer times

-   Request location permission only when the user chooses automatic
    location.
-   Determine coordinates using device location.
-   Allow manual city/location selection when permission is denied or
    unavailable.
-   Calculate Fajr, Sunrise, Dhuhr, Asr, Maghrib, and Isha.
-   Show today's prayer schedule and the next prayer with a countdown.
-   Show Hijri and Gregorian dates.
-   Allow calculation method selection.
-   Allow Asr juristic method selection (Shafi'i / standard or Hanafi).
-   Allow per-prayer notification preferences.
-   Allow configurable minute offsets before or after a prayer.
-   Handle timezone and daylight-saving changes.
-   Show the calculation settings used so users can understand the
    result.

### Azkar

-   Morning Azkar.
-   Evening Azkar.
-   Azkar after obligatory prayers.
-   Sleep Azkar.
-   Waking-up Azkar.
-   General daily remembrance.
-   Tasbeeh counter.
-   Display Arabic text, count, translation, transliteration (optional),
    and source/reference where available.
-   Tap to increment an item's count.
-   Show progress through a collection.
-   Persist progress locally.
-   Reset an item or collection.
-   Support favorites.
-   Support readable Arabic typography and adjustable text size.

### Qibla

-   Determine Qibla bearing from the current or manually selected
    location.
-   Use device compass sensors when available.
-   Show a clear calibration/help state when sensor readings are
    unreliable.
-   Provide a non-compass fallback showing the bearing in degrees.
-   Clearly explain that magnetic interference can affect compass
    accuracy.

### Settings

-   Language: Arabic / English.
-   Theme: system / light / dark.
-   Prayer calculation method.
-   Asr juristic method.
-   High-latitude adjustment where supported.
-   Manual location.
-   Prayer notification preferences.
-   Azkar reminder preferences.
-   Arabic font size.
-   Haptics on/off.
-   Reset local app data with confirmation.
-   About, privacy, and content sources.

## Post-MVP enhancements

Keep the architecture ready for these, but do not delay the MVP: - Audio
recitation for Azkar, with play/pause and repeat. - Home-screen
widgets. - Additional languages. - Calendar/monthly prayer timetable. -
Optional daily Azkar reminder schedules. - Optional cloud backup/sync,
only after a privacy review and explicit opt-in. - Wearable or
platform-specific integrations if justified. - Ramadan tools such as
Suhoor/Iftar reminders, if added as a separate feature.

# 3. Target platforms and technology

## Initial platform assumption

Build Android first, while keeping the codebase cross-platform-ready for
iOS. Confirm whether iOS should be included in the first public release
before platform-specific polishing.

## Stack

-   React Native.
-   Expo with a Development Build (not Expo Go as the production
    target).
-   TypeScript with strict mode.
-   Expo Router for navigation.
-   SQLite for durable local storage.
-   Zustand or a similarly lightweight state store for transient
    application state.
-   Zod for runtime validation of imported/static content and settings.
-   A maintained prayer-time calculation library behind an
    application-owned adapter. Evaluate the JavaScript/TypeScript Adhan
    library and verify its current API and license before adoption.
-   Expo Notifications for local notifications, subject to platform
    capability checks.
-   Expo Location for location access.
-   Expo Sensors or an appropriate native compass module for heading
    data.
-   Expo SecureStore only for secrets if any are introduced; do not
    store ordinary preferences there.
-   EAS Build for signed development, preview, and production builds.

Do not add a backend, user authentication, or remote database to the
MVP.

## Engineering standards

-   TypeScript strict mode; avoid `any`.
-   Feature-oriented modular structure.
-   Keep business logic out of React components.
-   Use dependency inversion for prayer calculations, location,
    notifications, compass, storage, and content repositories.
-   Validate all persisted settings and imported content.
-   Use explicit error/result types for expected failures.
-   Avoid throwing exceptions for normal user-facing failure paths.
-   Keep functions small and testable.
-   Do not put religious content directly inside UI components.
-   Never silently replace missing or invalid religious text with
    generated content.
-   Pin dependency versions and document native configuration.
-   Keep platform-specific behavior behind adapters.

# 4. Proposed project structure

``` text
src/
  app/
    _layout.tsx
    index.tsx
    (tabs)/
      index.tsx
      prayer-times.tsx
      azkar.tsx
      qibla.tsx
      settings.tsx

  core/
    config/
    errors/
    result/
    types/
    utils/
    validation/

  features/
    prayer-times/
      domain/
        entities/
        services/
        repositories/
      application/
        use-cases/
      infrastructure/
        calculation/
        location/
        persistence/
      presentation/
        components/
        screens/
        hooks/

    azkar/
      domain/
      application/
      infrastructure/
        content/
        persistence/
      presentation/
        components/
        screens/
        hooks/

    qibla/
      domain/
      application/
      infrastructure/
        compass/
      presentation/

    notifications/
      domain/
      application/
      infrastructure/
      presentation/

    settings/
      domain/
      application/
      infrastructure/
      presentation/

  shared/
    components/
    navigation/
    theme/
    localization/
    accessibility/

  database/
    migrations/
    schema/
    repositories/

  content/
    azkar/
      ar/
      en/
    metadata/

assets/
  fonts/
  icons/
  audio/                 # only if licensed audio is added
  images/

tests/
  unit/
  integration/
  fixtures/
```

Claude Code may refine the structure when implementation requires it,
but must preserve feature boundaries and testability.

# 5. Core domain models

Use stable IDs for all built-in content. Do not use array indexes as
persistent identifiers.

## Prayer configuration

``` ts
type PrayerName =
  | "fajr"
  | "sunrise"
  | "dhuhr"
  | "asr"
  | "maghrib"
  | "isha";

type AsrMethod = "standard" | "hanafi";

type PrayerCalculationSettings = {
  methodId: string;
  asrMethod: AsrMethod;
  highLatitudeRule: string;
  adjustmentsMinutes: Partial<Record<PrayerName, number>>;
};

type UserLocation = {
  latitude: number;
  longitude: number;
  displayName: string;
  timeZone: string;
  source: "device" | "manual";
};

type PrayerTime = {
  prayer: PrayerName;
  date: string; // Local calendar date: YYYY-MM-DD
  timestamp: string; // ISO timestamp with timezone-aware conversion
  localTime: string; // HH:mm
};
```

Store coordinates with sufficient precision. Always calculate and
display times in the selected location's timezone, not by assuming the
device timezone is the location timezone.

## Azkar content

``` ts
type ZikrCategory =
  | "morning"
  | "evening"
  | "after_prayer"
  | "sleep"
  | "waking"
  | "general";

type ZikrContent = {
  id: string;
  category: ZikrCategory;
  order: number;
  arabicText: string;
  englishTranslation?: string;
  transliteration?: string;
  recommendedCount: number;
  sourceType: "quran" | "hadith" | "other";
  sourceReference: string;
  sourceGrade?: string;
  notes?: string;
  audioAssetId?: string;
  contentVersion: number;
};
```

Religious content must be versioned and immutable within a published
content release. Corrections should be traceable in a content changelog.

## User progress

``` ts
type ZikrProgress = {
  zikrId: string;
  localDate: string;
  completedCount: number;
  completedAt?: string;
  updatedAt: string;
};

type FavoriteZikr = {
  zikrId: string;
  createdAt: string;
};
```

Define whether progress resets daily per category or is retained as
historical completion. For the MVP, retain local daily progress history
and show today's progress by default.

## Notification preferences

``` ts
type PrayerNotificationPreference = {
  prayer: PrayerName;
  enabled: boolean;
  offsetMinutes: number; // negative = before, positive = after
  soundEnabled: boolean;
};

type AzkarReminderPreference = {
  id: string;
  category: "morning" | "evening" | "sleep" | "waking";
  enabled: boolean;
  localTime: string; // HH:mm
};
```

# 6. Prayer times --- functional requirements

## Calculation

-   Use a well-maintained, deterministic calculation library.
-   Encapsulate it behind `PrayerCalculationProvider`.
-   Support multiple recognized calculation methods, including at
    minimum:
    -   Muslim World League
    -   ISNA
    -   Umm al-Qura
    -   Egyptian General Authority of Survey
    -   University of Islamic Sciences, Karachi
    -   Moonsighting Committee Worldwide, if supported by the selected
        library
-   Do not assume one method is correct for every community.
-   Provide a clear settings description and allow the user to choose.
-   Support standard and Hanafi Asr calculation.
-   Support high-latitude adjustments where applicable.
-   Allow minute-level adjustments per prayer.
-   Validate the library's output around midnight, polar/high-latitude
    conditions, and daylight-saving transitions.
-   Sunrise is displayed but is not treated as an obligatory prayer
    notification by default.
-   Do not label a prayer as missed or invalid based only on a
    background calculation.

## Location

-   Ask for foreground location permission with a clear explanation.
-   Do not request background location for the MVP.
-   If permission is denied, provide a manual location workflow.
-   Do not repeatedly prompt after denial.
-   Do not transmit coordinates to a server.
-   Persist the chosen location locally.
-   Allow the user to refresh the device location manually.
-   Show the selected city/location and timezone in settings.

## Prayer screen

Display: - Current local date and Hijri date. - Selected location. -
Next prayer name and countdown. - Six daily time rows. - Highlight the
next upcoming prayer. - Notification state for each prayer. - Entry
point to calculation settings.

Countdown must be recalculated safely when the app returns to the
foreground and when the date changes. Avoid relying on a timer as the
source of truth.

# 7. Notifications

Notifications are a critical feature and must be tested on physical
devices.

## Prayer notifications

-   User chooses which prayers trigger notifications.
-   Support at-prayer-time and configurable before/after offsets.
-   Explain notification permission before requesting it.
-   Schedule only a safe number of upcoming notifications within OS
    limits.
-   Recalculate and reschedule when location, calculation method,
    offsets, timezone, or date changes.
-   Reconcile schedules when the app launches and returns to the
    foreground.
-   Handle device reboot and OS-specific scheduling behavior where
    supported.
-   Do not promise exact delivery when the operating system may defer
    notifications.
-   Provide a test notification action in settings.

## Azkar reminders

-   Optional morning, evening, and sleep reminders.
-   User-configurable local times.
-   No reminder should be enabled without explicit user consent.
-   Avoid duplicate notifications after rescheduling.
-   Provide a master notification toggle.

## Notification architecture

Create a `NotificationScheduler` interface. Keep scheduling policy in
application services and platform-specific calls in infrastructure.

# 8. Azkar --- content quality and user experience

## Content requirements

Religious content is the highest-risk part of this product from a trust
perspective.

-   Use verified, traceable sources for every included item.
-   Quranic text must be checked against a trusted canonical Quran
    source.
-   Hadith wording and references must be checked against reliable
    published sources.
-   Include source references and grades where available and
    appropriately established.
-   Do not invent, paraphrase, or AI-generate Arabic supplications and
    present them as prophetic wording.
-   Do not claim a Hadith is authentic unless the cited source supports
    that grading.
-   Distinguish Quran, Hadith, and general supplications.
-   Have Arabic content reviewed by a qualified Arabic/Islamic content
    reviewer before release.
-   Record source, edition/collection, reference number where available,
    reviewer, review date, and content version in the content
    repository.
-   Respect licenses and attribution requirements for all text,
    translations, fonts, and audio.
-   Do not scrape and republish copyrighted translations or audio
    without permission.

## Azkar categories

MVP categories: 1. أذكار الصباح --- Morning. 2. أذكار المساء ---
Evening. 3. أذكار بعد الصلاة --- After prayer. 4. أذكار النوم --- Before
sleep. 5. أذكار الاستيقاظ --- Upon waking. 6. أذكار متنوعة --- General
Azkar.

## Azkar interaction

-   Each item shows Arabic text prominently.
-   Show recommended repetition count clearly.
-   A large tap target increments the counter.
-   Show remaining count and completion state.
-   Prevent accidental double-taps from causing confusing UI behavior.
-   Offer reset with confirmation.
-   Move to the next item when the current item is complete, but do not
    force navigation.
-   Allow users to favorite an item.
-   Preserve progress when the app is closed.
-   Include a category-level progress indicator.
-   Provide optional English translation and transliteration.
-   Let the user adjust Arabic text size.
-   Support copy/share of an item with its reference, without altering
    the source wording.

## Content data format

Keep bundled content in validated JSON or TypeScript data files,
separate from UI. Validate it at build/test time using Zod.

Example shape (illustrative only; not religious content):

``` json
{
  "id": "stable-content-id",
  "category": "morning",
  "order": 1,
  "arabicText": "VERIFIED ARABIC TEXT GOES HERE",
  "englishTranslation": "Reviewed translation goes here",
  "recommendedCount": 3,
  "sourceType": "hadith",
  "sourceReference": "Exact verified source reference",
  "sourceGrade": "Only if verified",
  "contentVersion": 1
}
```

The placeholder above must never ship as actual content.

# 9. Qibla

-   Calculate the initial bearing from the selected coordinates to the
    Kaaba.
-   Keep the bearing calculation independent from the compass UI.
-   Read device heading through a sensor adapter.
-   Apply smoothing carefully; do not make the compass feel unstable.
-   Detect unavailable sensors and permission/device limitations.
-   Show calibration guidance when readings appear unreliable.
-   Display the numeric Qibla bearing as a fallback.
-   Provide a clear indicator of sensor accuracy where available.
-   Do not imply that a device compass is perfectly accurate.

Test the bearing calculation against known reference coordinates and an
independently verified calculation.

# 10. Localization, RTL, and accessibility

## Languages

-   Arabic is the default language on first launch unless platform
    localization indicates a supported preference.
-   English is supported from the first release.
-   All UI strings must be externalized.
-   Changing language must not change religious source text.
-   Arabic screens must use RTL layout; English screens must use LTR.
-   Ensure mixed Arabic/Latin references and numbers render correctly.

## Typography

-   Choose a high-quality, properly licensed Arabic font with clear
    diacritics.
-   Test Quranic and Hadith text with tashkeel.
-   Ensure line height and letter spacing are suitable for Arabic.
-   Keep Arabic text selectable and readable.
-   Never truncate religious text without a clear expand/collapse
    interaction.

## Accessibility

-   Large touch targets.
-   Screen-reader labels for prayer times, counters, and compass state.
-   Dynamic text scaling.
-   Sufficient contrast in light and dark themes.
-   Do not rely on color alone to communicate completion or upcoming
    prayer.
-   Respect reduced-motion preferences where supported.

# 11. UI/UX direction

Create a premium, calm, modern visual identity.

Suggested direction: - Deep navy / emerald accents with warm neutral
backgrounds. - Light and dark themes. - Clean cards, subtle borders,
restrained shadows. - Arabic typography as a core design element. -
Avoid excessive gradients, decorative clutter, and gamified badges. -
Consistent spacing and iconography. - Smooth but restrained transitions.

## Main navigation

Use a bottom tab bar with four primary destinations: 1. الرئيسية ---
Home. 2. الصلاة --- Prayer times. 3. الأذكار --- Azkar. 4. القبلة ---
Qibla.

Settings should be accessible from the home screen/header and navigation
without overcrowding the tab bar.

## Home screen

Show: - Greeting and date. - Location. - Next prayer and countdown. -
Today's prayer summary. - Quick links to Morning Azkar, Evening Azkar,
and Tasbeeh. - A simple daily Azkar progress summary. - No ads in the
MVP.

## First-launch onboarding

1.  Welcome and concise explanation.
2.  Choose Arabic or English.
3.  Explain location usage and offer automatic or manual location.
4.  Choose a prayer calculation method, with a sensible suggested
    default based on selected region but always editable.
5.  Explain and request notification permission only after the user
    understands the benefit.
6.  Land on the home screen.

Do not block access to Azkar if location permission is denied.

# 12. Local database and persistence

Use SQLite with migrations.

Suggested tables: - `app_settings` - `user_location` -
`prayer_calculation_settings` - `prayer_notification_preferences` -
`azkar_reminder_preferences` - `zikr_progress` - `favorite_azkar` -
`content_metadata`

Bundled religious content may remain in versioned application assets for
the MVP. If copied into SQLite for search or user annotations, preserve
the source version and stable IDs.

Requirements: - Database migrations must be repeatable and tested. -
Never delete user progress during a content update unless a migration
explicitly requires it. - Use transactions for multi-record updates. -
Store dates in a consistent, documented format. - Keep user data local
by default. - Provide a clear local-data reset option.

# 13. Privacy and security

-   No account required.
-   No backend required for MVP.
-   No location upload.
-   No audio recording in the MVP.
-   No contacts, microphone, or unrelated permissions.
-   Request only permissions needed for a feature and only when the user
    activates it.
-   Document what data is stored locally.
-   Do not include advertising or tracking SDKs in the MVP.
-   If optional analytics are ever proposed, require an explicit
    product/privacy decision and disclose them clearly.
-   Avoid logging precise coordinates or sensitive user activity.
-   Include a plain-language privacy notice.

# 14. Error handling and edge cases

Handle at least: - Location permission denied. - Location services
disabled. - Location lookup timeout. - Invalid or unavailable manual
location. - No compass sensor. - Unreliable compass readings. -
Notification permission denied. - OS notification scheduling limits. -
Timezone change while traveling. - Daylight-saving transition. - App
opened after midnight. - High-latitude prayer calculation. - Calculation
library returning an unsupported or invalid result. - Missing or invalid
bundled content. - Database migration failure. - App killed and reopened
during an Azkar session. - Device language changed after onboarding.

Errors must be understandable and actionable. Never silently show stale
prayer times as current without indicating that the location or schedule
may need refreshing.

# 15. Testing strategy

## Unit tests

-   Prayer calculation adapter and settings mapping.
-   Date/time and timezone conversion.
-   Next-prayer selection.
-   Countdown calculations.
-   High-latitude handling.
-   Qibla bearing calculations.
-   Azkar counter increment, completion, reset, and persistence rules.
-   Content schema validation.
-   Notification schedule generation.
-   Settings validation and migration functions.

## Integration tests

-   First-launch onboarding.
-   Automatic and manual location flows.
-   Prayer calculation settings persistence.
-   Notification scheduling and rescheduling.
-   Azkar progress persistence after app restart.
-   Favorites persistence.
-   Language switching and RTL/LTR behavior.
-   Database migrations from each released schema version.

## Device tests

Test on physical Android devices for: - Location permission flows. -
Compass sensor behavior. - Notification delivery and channels. - Device
reboot. - Background/foreground transitions. - Battery optimization
restrictions. - Timezone and daylight-saving changes. - Small and large
screens. - Arabic font rendering.

Add iOS tests when iOS is included in the release scope.

## Religious content QA

Create a separate content verification checklist: - Exact Arabic wording
checked. - Diacritics checked where supplied. - Count checked. -
Category/context checked. - Source and reference checked. - Hadith
grading checked where applicable. - Translation reviewed. - Reviewer and
review date recorded. - Attribution/license checked.

A build must not be marked release-ready while placeholder or unreviewed
religious content remains.

# 16. Milestones and implementation order

Claude Code should implement continuously in small, verifiable
increments. Do not stop after generating a plan. After each milestone,
run relevant checks, fix failures, and update the project documentation.

## Milestone 0 --- Repository and engineering foundation

-   Inspect the repository before changing files.
-   Confirm existing code, package manager, and conventions.
-   Initialize Expo/React Native TypeScript if the repository is empty.
-   Configure strict TypeScript, linting, formatting, tests, and Expo
    development build.
-   Establish folder structure and navigation shell.
-   Add README with exact setup/build commands.

**Acceptance:** App builds and launches on an Android development
device/emulator.

## Milestone 1 --- Design system and onboarding

-   Theme tokens and typography.
-   Arabic/English localization.
-   RTL/LTR layout.
-   Navigation.
-   First-launch onboarding.
-   Settings persistence.

**Acceptance:** Onboarding works, language switches correctly, and core
screens render in both directions.

## Milestone 2 --- Prayer times

-   Prayer calculation adapter.
-   Calculation method and Asr settings.
-   Location permission and manual location.
-   Daily schedule and next-prayer countdown.
-   Timezone/date handling.

**Acceptance:** Prayer times are reproducible for test coordinates and
settings; no network is needed for calculation.

## Milestone 3 --- Azkar

-   Verified content schema and initial reviewed content dataset.
-   Category browsing.
-   Zikr reader/counter.
-   Favorites.
-   Daily progress and persistence.
-   Text-size controls.

**Acceptance:** User can complete and reset Azkar, close the app, reopen
it, and see correctly persisted progress.

## Milestone 4 --- Notifications

-   Permission education and request flow.
-   Prayer notification preferences.
-   Azkar reminders.
-   Schedule generation and reconciliation.
-   Test notification.

**Acceptance:** Preferences produce the expected local schedules on
supported physical devices; denied permission is handled gracefully.

## Milestone 5 --- Qibla

-   Bearing calculation.
-   Compass adapter.
-   Calibration and fallback UI.

**Acceptance:** Bearing matches verified test fixtures; unsupported
sensors show a useful fallback.

## Milestone 6 --- Quality and release preparation

-   Accessibility review.
-   Arabic content review.
-   Performance and offline tests.
-   Database migration tests.
-   Privacy review.
-   App icon and splash screen.
-   Android release build and signing configuration.
-   Store listing draft and screenshots.

**Acceptance:** All release-blocking tests pass; no placeholder
religious content; privacy and permission disclosures are accurate.

# 17. Definition of done

A feature is not done merely because its screen exists.

Every feature must have: - Domain logic separated from UI. - Loading,
empty, success, and error states as appropriate. - Input and
persisted-data validation. - Unit tests for meaningful business rules. -
Accessibility labels and appropriate touch targets. - Arabic and English
support where user-facing. - RTL/LTR verification. - Offline behavior
verified where applicable. - Documentation for non-obvious decisions.

The MVP is complete only when: - Prayer times work with automatic and
manual location. - Calculation method and Asr method are configurable. -
Next prayer and countdown are correct across date/time boundaries. -
Prayer notifications and Azkar reminders work within OS constraints. -
All six Azkar categories are available with reviewed content. - Counter,
favorites, and progress persist locally. - Qibla works with a sensor and
provides a fallback. - Arabic and English layouts are usable. - Core
functionality works offline. - No account or backend is required. - No
unverified or placeholder religious text ships.

# 18. Claude Code operating instructions

You are the lead mobile engineer. Build this product to the
specification.

1.  Start by inspecting the repository and report its current state
    briefly.
2.  If the repository already contains code, preserve working
    functionality and adapt the architecture rather than replacing
    everything blindly.
3.  Create `docs/IMPLEMENTATION_PLAN.md` with a concise task checklist
    derived from this specification.
4.  Create `docs/DECISIONS.md` and record important technical/product
    decisions and their rationale.
5.  Implement one milestone at a time, in order, unless a dependency
    requires otherwise.
6.  Do not stop after writing plans. Continue implementing, testing, and
    fixing issues.
7.  Before adding a dependency, verify that it is maintained, compatible
    with the Expo SDK in use, and appropriately licensed.
8.  Never invent religious content, references, Hadith gradings, or
    repetition counts. Use only reviewed source material. If verified
    content is not available, implement the content infrastructure and
    clearly mark the dataset as incomplete rather than fabricating
    entries.
9.  Do not introduce a backend, accounts, analytics, ads, or audio
    recording into the MVP.
10. Keep all core prayer calculations and Azkar reading available
    offline.
11. Run TypeScript, lint, unit tests, and relevant platform checks after
    each milestone.
12. Fix failing checks before proceeding.
13. Keep documentation, implementation checklist, and actual project
    state synchronized.
14. Do not claim a physical-device test passed unless it was actually
    performed.
15. At the end of each milestone, summarize files changed, tests run,
    results, known limitations, and the next milestone.
16. If a product decision is genuinely blocking, record the question and
    use the safest configurable default rather than silently hardcoding
    an irreversible assumption.

## Required initial deliverables

-   Working Expo React Native TypeScript application.
-   Navigation and design system.
-   Arabic and English localization foundation.
-   SQLite schema and migration system.
-   Prayer calculation abstraction.
-   Azkar content model and validation.
-   Unit-test foundation.
-   `README.md`.
-   `docs/IMPLEMENTATION_PLAN.md`.
-   `docs/DECISIONS.md`.
-   This specification retained at `docs/PRODUCT_SPEC.md`.

# 19. Product decisions to confirm

The following are defaults for implementation until the product owner
confirms otherwise:

  Decision             Proposed default
  -------------------- -------------------------------------------
  App name             أذكار المسلم / Azkar Al Muslim
  Platform             Android first; architecture ready for iOS
  Business model       Free
  Languages            Arabic and English
  Backend              None for MVP
  Accounts             None
  Offline support      Required
  Location             On-device, with manual fallback
  Prayer calculation   User-selectable; suggest based on region
  Asr method           User-selectable standard / Hanafi
  Religious content    Verified sources and human review
  Audio                Post-MVP
  Ads and tracking     None in MVP
  Audio recording      Not included

Do not treat a suggested prayer calculation method as a religious
ruling. Let users choose the method followed by their local mosque or
community.

------------------------------------------------------------------------

**End of specification.**
