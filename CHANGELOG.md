# Changelog

All notable changes to Werd are recorded here, newest first. Versions follow [Semantic Versioning](https://semver.org/): the version name is set in `package.json` and shown in the app and on Google Play. The Play version code is raised by EAS on each production build and is not recorded here.

Add each change under `Unreleased` in the pull request that makes it. `npm run version:bump -- patch|minor|major` moves those notes under the new version.

## [Unreleased]

## [0.1.3] - 2026-12-22

### Added

- A notice on the Prayer tab when exact timing is not allowed, with a button to allow it (#60)

### Changed

- Prayer alerts use Android's alarm-clock delivery, so battery saving does not delay them; the status bar shows an alarm icon (#60)

### Fixed

- The progress bar on the prayer widgets keeps moving without opening the app when exact timing is not allowed (#60)

## [0.1.2] - 2026-12-20

### Added

- The iPhone app, ready for TestFlight and the App Store (#58)

## [0.1.1] - 2026-12-16

### Added

- A calendar screen, and a choice of date on the prayer widgets (#43)
- A colour choice and background transparency for the widgets (#49)
- The version and build number on the About screen, and this changelog (#54)

### Changed

- The app, widgets and launcher icon in green and ivory, with new tab icons (#45, #47)
- Redesigned widgets (#49)
- The wide widget fills its bar for the current prayer time (#52)

## [0.1.0] - 2026-12-12

First production build (version code 2).

### Added

- Prayer times with an offline city list and Hijri dates
- Prayer and azkar notifications
- The Azkar reader, My Werd, the library and the home card
- The offline Qibla compass
- Home screen prayer and azkar widgets
- Onboarding, settings, Arabic and English with right-to-left layout
- The privacy policy and the About page
