# Changelog

All notable changes to Werd are recorded here, newest first. Versions follow [Semantic Versioning](https://semver.org/): the version name is set in `package.json` and shown in the app and on Google Play. The Play version code is raised by EAS on each production build and is not recorded here.

Add each change under `Unreleased` in the pull request that makes it. `npm run version:bump -- patch|minor|major` moves those notes under the new version.

## [Unreleased]

## [1.1.28] - 2026-12-31

### Added

- Azkar that were left out are back after another review, among them three in the morning and evening list and one in the waking list (#112)

### Changed

- The counter asks for the number of times in eight more azkar whose text or evidence states it (#112)

### Removed

- One entry that named a kind of takbeer and held no zikr to read (#112)

## [1.1.27] - 2026-12-30

### Fixed

- The option just chosen in Settings (theme, language) stays a rounded pill on Android instead of turning square (#110)

## [1.1.26] - 2026-12-30

### Changed

- The privacy policy says that some phones copy Werd's data when you move to a new phone (#92)

## [1.1.25] - 2026-12-30

### Added

- Settings say when alerts cannot come because no location is set, or because a category is turned off or silenced in the phone's settings (#88)
- A hint for phones that stop apps you rarely open (#88)

### Changed

- Reminder times step past midnight (#88)
- Allowing notifications in the phone's settings finishes turning them on in Werd (#88)

### Fixed

- Your own sound file stays when you pick it again from the phone's list (#88)
- On Android 12, an alert whose sound is gone plays the default sound instead of not coming at all (#88)
- The test on the settings page plays the sound you chose (#88)
- Failures show beside their button (#88)

## [1.1.24] - 2026-12-30

### Added

- A button at the top of the azkar reader takes back the last count (#89)
- The phone vibrates when a repeated zikr is complete, with a switch in Settings (#89)
- The screen stays on while you read azkar, until five minutes pass without a touch (#89)
- An empty My Werd or Favorites list has a button to the library (#89)

### Changed

- A list you have started opens at the first zikr left (#89)
- Removing a zikr from My Werd or Favorites asks first (#89)
- In the My Werd editor, tap a zikr, then use the buttons at the bottom (#89)
- Screen readers say which zikr comes next and give each a numbered heading (#89)

### Fixed

- Extra taps after a finished count no longer count the next zikr (#89)
- Touching anything else after a finished count keeps the list in place (#89)
- Evidence and references stay open when you scroll away (#89)
- Tapping a row twice quickly no longer opens its screen twice (#89)
- Long library sections open faster (#89)

## [1.1.23] - 2026-12-30

### Added

- On a phone in Arabic the app is now called ورد under its icon and in the phone's settings (#90)

### Changed

- Counting azkar does less work, so fast taps keep up better on slow phones (#90)
- The app is smaller: parts it never used are left out (#90)
- Android's settings no longer offer a language for Werd, which had no effect; choose it in Werd (#90)

### Fixed

- Dialogs and the navigation bar follow the theme chosen in Werd, not the phone's (#90)

## [1.1.22] - 2026-12-30

### Added

- The About screen shows the licenses of the open source libraries in Werd (#91)

### Changed

- The app no longer carries the English translations it never showed (#91)

### Fixed

- The tasbih after prayer and before sleep, and three other azkar, count to the number their source gives instead of finishing after one tap (#91)
- Two azkar that were shown mostly in small text now follow your text size (#91)

## [1.1.21] - 2026-12-30

### Added

- Werd asks whether you are somewhere else when your phone's time zone changes (#85)
- Settings can show your city's times in the phone's time zone when only the hours are wrong (#85)

### Changed

- You can set your location directly on Home and Qibla (#85)
- You can choose a city while Werd is finding your location (#85)

### Fixed

- A position found late no longer replaces the city you chose (#85)
- The message that location was not allowed goes away once a place is saved (#85)
- Near some borders, times are no longer an hour off after the clocks change (#85)
- Screen readers now announce the saved location, the answer about notifications, and failed saves (#85)

## [1.1.20] - 2026-12-30

### Added

- Press a day in the calendar to see its prayer times (#86)

### Changed

- The Hijri date can be adjusted in the calendar itself, which says when an adjustment is in use (#86)
- The date on Home and Prayer has an arrow to show that it opens the calendar (#86)

### Fixed

- Times follow the phone's 24-hour clock in the app, alerts and widgets (#86)
- Prayer names and times around the ring on Home no longer cover each other in northern countries (#86)
- Signs such as -1 and 45° are on the right side of the number in Arabic (#86)
- Arabic wording of alert offsets and of the spoken countdown (#86)
- Screen readers read the ring's times in order and say which month the calendar shows (#86)

## [1.1.19] - 2026-12-30

### Changed

- The after-prayer azkar are suggested for 40 minutes after the prayer time instead of 20 (#84)

### Fixed

- The evening azkar no longer open already finished when you read the morning ones, and after-prayer azkar start again with each prayer (#84)
- Counts are no longer lost at midnight while you read (#84)
- Where Isha falls after midnight, Werd suggests evening azkar until Isha, then after-prayer azkar (#84)
- A failed clean-up no longer stops counting or endangers My Werd (#84)
- A count or favorite made while My Werd is saving is no longer lost (#84)
- A tap made while a list starts again no longer comes back later (#84)

## [1.1.18] - 2026-12-30

### Changed

- Prayer alerts and the prayer widgets now keep going for 30 days without opening Werd, even offline (#83)
- Tapping an alert closes screens left open, so Back no longer repeats old ones (#83)
- On iPhone, prayer alerts can come through a Focus that allows time sensitive notifications (#83)

### Fixed

- New prayer alerts no longer stop when old ones are left uncleared (#83)
- An alert that Android delivers late is no longer lost when you open Werd before it arrives (#83)
- Alerts and widgets stay up to date after an app update, even before you open Werd (#83)

## [1.1.17] - 2026-12-30

### Fixed

- Messages are no longer cut after two lines on Android, and their button is in Arabic in the Arabic app (#87)
- Plus and minus stay on the screen, and their label readable, with larger text (#87)
- Quick taps on plus and minus, and on the azkar text size, all count (#87)
- Screen readers say the new value after plus or minus (#87)
- Switches that are off, and the colours in dark mode, are easier to see (#87)
- A long sound name no longer breaks the word beside it (#87)
- Button labels on two lines are centred (#87)

## [1.1.16] - 2026-12-30

### Added

- The widgets fit themselves to a home screen turned sideways (#80)

### Changed

- The azkar widgets keep suggesting for 30 days without opening Werd, instead of 7 (#80)
- In light mode the small widgets switch to dark text sooner, so they stay readable when see-through (#80)
- At large text sizes the azkar widget shows fewer lists, with their whole names (#80)

### Fixed

- Prayer times in the widgets no longer lose a digit with larger or bold text (#80)
- The widgets keep up with the prayers in Battery Saver (#80)
- Turning off exact alarms no longer stops the alerts and widgets until Werd is opened (#80)
- Without exact alarms, a widget hardly ever still counts down after a prayer has begun (#80)
- Werd no longer crashes on devices without home screen widgets (#80)
- A long place name no longer hides the date in the wide widget (#80)
- The small widget's bottom line is no longer cut in Arabic (#80)
- The large widget's picture and description in the widget list are correct (#80)

## [1.1.15] - 2026-12-30

### Changed

- Every pull request now also compiles and tests the Android code, checks the app's permissions and runs the tests in two time zones (#82)

## [1.1.14] - 2026-12-30

### Added

- Cities that share a name now show their region, so you can choose the right one (#81)
- City search says that small places are not in the list and what to do instead (#81)

### Changed

- City data is updated from GeoNames (#81)

### Fixed

- City search finds everyday spellings such as Qena, Fayoum, El Mansoura and Al Ahsa (#81)
- City search lists the city with exactly the name you typed first (#81)
- Hundreds of cities in Arab countries can now be found and shown in Arabic (#81)
- Rabat, Basra, Suez, Sharjah, Sohar and other cities show their right Arabic name (#81)
- The keyboard no longer covers the city search results (#81)

## [1.1.13] - 2026-12-30

### Added

- In and near Makkah, the Qibla is worked out from where your phone is, and Werd asks for that position when it needs it (#79)

### Changed

- On Android the Qibla compass no longer needs location access (#79)
- Without a compass reading the dial is dimmed, and the reason is shown above it (#79)

### Fixed

- The Qibla is right on tablets and unfolded phones when the screen is turned (#79)
- Werd no longer says that you face the Qibla while the compass is unreliable, and screen readers now read the request to calibrate (#79)
- On iPhone the compass starts again by itself after a magnetic disturbance (#79)

## [1.1.12] - 2026-12-30

### Changed

- With large system text, azkar text now grows more than before (#78)

### Fixed

- Vowel marks and letter tails are no longer cut off in azkar, verses and labels (#78)
- With large system text, lines of azkar, evidence and references no longer run into each other (#78)

## [1.1.11] - 2026-12-30

### Added

- Home and the Prayer tab ask once whether to change the calculation method when it does not fit your city's country (#77)

### Changed

- On the first start, Werd opens in English on an English phone, and in Arabic on phones set to neither language (#77)
- The error page shows what went wrong and what to do if Werd still does not open (#77)

### Fixed

- Skipping the location during setup no longer fixes a guessed calculation method, which could make Fajr up to 28 minutes late (#77)
- Prayer alerts are set as soon as setup says that notifications are on (#77)
- The splash screen stays until the first screen is ready (#77)
- Werd still opens when it does not know a saved setting (#77)
- Arabic stays right to left when the phone's language changes while Werd is open (#77)

## [1.1.10] - 2026-12-30

### Fixed

- With the Umm al-Qura method, Isha in Ramadan is 2 hours after Maghrib; if you added 30 minutes to Isha yourself, set it back to 0 (#76)
- Far from the equator, Isha no longer comes hours too early on a night or two in summer (#76)
- In the far north, Asr is correct in winter and always between Dhuhr and Maghrib (#76)
- In the far south, the automatic high latitude rule no longer puts Isha and Fajr at almost the same minute (#76)
- A prayer is no longer shown as 1 minute away after its time has begun (#76)

## [1.1.9] - 2026-12-30

### Changed

- In the azkar lists, the evidence and the references of each zikr start closed, side by side under its card, so the list is easier to follow (#74)
- When the count of a zikr is finished, the list moves on to the next zikr (#74)

## [1.1.8] - 2026-12-23

### Changed

- iPhone builds upload to the Werd app in App Store Connect (#72)

## [1.1.7] - 2026-12-23

### Added

- A prayer widget one row high, with only the names and times (#67)
- Choose whether the prayer widgets show sunrise (#67)

### Changed

- The widget pictures on Android 11 and earlier show the current design (#67)

## [1.1.6] - 2026-12-23

### Added

- Choose the sound of prayer alerts on Android: any of the phone's notification sounds, your own file such as an azan, or silent. One choice covers all prayers, and each prayer can have its own (#70)

## [1.1.5] - 2026-12-23

### Added

- Press a prayer on the Prayer tab, or its new Notifications row, to open the notification settings (#66)

### Changed

- The notification settings say which sound alerts play, and why sunrise's alert starts off (#66)

## [1.1.4] - 2026-12-23

### Added

- Choose the colour of the whole app in Settings, from the eleven colours the widgets had (#64)

### Changed

- The app, the home screen widgets and the notification icon share one colour. A colour already chosen for the widgets now colours the app too (#64)

## [0.1.4] - 2026-12-23

### Added

- Swipe left or right to move between the tabs (#62)
- Settings is now a tab, next to Home, Prayer, Azkar and Qibla (#62)

### Changed

- A new look, Subha: the day as a string of prayer beads, in porcelain, cobalt and turquoise, with new fonts (#62)
- Home shows the day as a ring of beads with the next prayer and its countdown in the middle (#62)
- Prayer times run down a thread, with now and the next prayer set into it (#62)
- Each azkar list shows its progress as a row of beads, and the counter in the reader moves a bead with every count (#62)
- The Qibla compass is a ring of beads, with the Qibla as the turquoise bead (#62)
- The widget settings have their own screen, opened from Settings (#62)
- The home screen widgets take the app's new colours by default: Cobalt is a new widget colour, with its progress in turquoise. Green and the other colours stay as choices (#62)
- Notifications are tinted in the app's cobalt (#62)
- The wide prayer widget's progress bar is one line, from the previous prayer to the next, like the small and large widgets (#62)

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
