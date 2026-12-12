import type { Strings } from './ar';

type DeepStrings<T> = { [K in keyof T]: T[K] extends string ? string : DeepStrings<T[K]> };

export const en: DeepStrings<Strings> = {
  app: { name: 'Werd' },
  tabs: { home: 'Home', prayer: 'Prayer', azkar: 'Azkar', qibla: 'Qibla' },
  home: {
    greeting: 'Assalamu alaikum',
    settings: 'Settings',
    comingSoon: "Today's prayer times and suggested azkar will appear here.",
  },
  prayer: { title: 'Prayer times', comingSoon: 'Prayer times will appear here.' },
  azkar: { title: 'Azkar', comingSoon: 'Azkar will appear here.' },
  qibla: { title: 'Qibla', comingSoon: 'The Qibla direction will appear here.' },
  onboarding: {
    welcomeTitle: 'Welcome to Werd',
    welcomeBody: 'Prayer times, daily azkar and the Qibla. No internet, no ads, no accounts.',
    chooseLanguage: 'Choose the app language',
    continue: 'Continue',
    back: 'Back',
    locationTitle: 'Your location',
    locationBody:
      'Your location is used only to calculate prayer times and the Qibla. It stays on your phone.',
    useDeviceLocation: 'Use device location',
    locating: 'Finding your location...',
    locationSaved: 'Location saved',
    locationDenied:
      'Location access was not allowed. You can continue and set it later in Settings.',
    locationFailed: 'Your location could not be found. Turn on location services and try again.',
    locationBlocked:
      'Location access is turned off for Werd. Allow it in the system settings, then try again.',
    openSystemSettings: 'Open system settings',
    skipLocation: 'Skip for now',
    currentLocation: 'Current location',
    methodTitle: 'Calculation method',
    methodBody:
      'Authorities calculate prayer times differently. We suggest one for your region; you can change it at any time.',
    suggested: 'Suggested',
    asrTitle: 'Asr time',
    finish: 'Start',
  },
  settings: {
    title: 'Settings',
    language: 'Language',
    theme: 'Appearance',
    themeSystem: 'Match device',
    themeLight: 'Light',
    themeDark: 'Dark',
    method: 'Calculation method',
    location: 'Location',
    noLocation: 'Not set',
    restartNote: 'The app restarts to change the layout direction.',
  },
  common: { saveFailed: 'Could not save. Try again.' },
  startup: {
    title: 'Werd could not start',
    body: 'Something went wrong while opening the app data saved on this phone.',
    retry: 'Try again',
  },
  languages: { ar: 'العربية', en: 'English' },
  asr: { standard: "Standard (Shafi'i, Maliki, Hanbali)", hanafi: 'Hanafi' },
  methods: {
    MuslimWorldLeague: 'Muslim World League',
    NorthAmerica: 'Islamic Society of North America',
    UmmAlQura: 'Umm al-Qura, Makkah',
    Egyptian: 'Egyptian General Authority of Survey',
    Karachi: 'University of Islamic Sciences, Karachi',
    MoonsightingCommittee: 'Moonsighting Committee Worldwide',
    Dubai: 'Dubai',
    Kuwait: 'Kuwait',
    Qatar: 'Qatar',
    Singapore: 'Singapore',
    Turkey: 'Diyanet, Turkey',
    Tehran: 'Institute of Geophysics, University of Tehran',
  },
};
