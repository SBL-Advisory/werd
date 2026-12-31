import {
  DEFAULT_NOTIFICATIONS,
  type NotificationPreferences,
} from '@/features/notifications/domain/preferences';
import type { CalculationMethodId, HighLatitudeRule } from '@/features/prayer/domain/methods';
import { DEFAULT_APP_COLOR, type AppColor } from '@/theme/app-color';
import type { ThemePreference } from '@/theme/theme';

export const LANGUAGES = ['ar', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Which date the prayer widgets show. */
export type WidgetDate = 'hijri' | 'gregorian' | 'both' | 'none';

export type AppSettings = {
  language: Language;
  theme: ThemePreference;
  /** The colour of the app, the home screen widgets and the notification icon. */
  color: AppColor;
  /** The language step of onboarding is done; after a direction reload it resumes at location. */
  languageConfirmed: boolean;
  onboarded: boolean;
  /** Days added to the Hijri date, -2 to 2, for places where the month started earlier or later. */
  hijriAdjustment: number;
  notifications: NotificationPreferences;
  /**
   * Calculation methods the user keeps in a country where another is suggested,
   * such as "EG:NorthAmerica". Each pair is asked about once.
   */
  keptMethods: string[];
  /**
   * The phone's time zone in which the user said that the saved place stays, such
   * as Asia/Riyadh for Cairo. Null again once the phone has left that zone.
   */
  keptInZone: string | null;
  /** The same for zones across a border near the place: kept until another place is saved. */
  keptNearbyZones: string[];
  /** Step on the Azkar text size scale, 0 smallest. See AZKAR_TEXT_SIZES. */
  azkarTextSize: number;
  /** Whether the phone vibrates when a zikr said more than once is counted to its end. */
  azkarVibration: boolean;
  widgetDate: WidgetDate;
  /** Whether the prayer widgets that list the day's times include sunrise. */
  widgetSunrise: boolean;
  /** How clear the widgets' background is, in percent: 0 is solid, 100 is clear. */
  widgetTransparency: number;
};

export const DEFAULT_SETTINGS: AppSettings = {
  // Before a language is chosen, the phone's own is used instead when Werd has it.
  language: 'ar',
  theme: 'system',
  color: DEFAULT_APP_COLOR,
  languageConfirmed: false,
  onboarded: false,
  hijriAdjustment: 0,
  notifications: DEFAULT_NOTIFICATIONS,
  keptMethods: [],
  keptInZone: null,
  keptNearbyZones: [],
  azkarTextSize: 1,
  azkarVibration: true,
  widgetDate: 'both',
  widgetSunrise: true,
  widgetTransparency: 0,
};

export type PrayerName = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type UserLocation = {
  latitude: number;
  longitude: number;
  /** The bundled city the location is named after, or null when none is near. */
  cityId: number | null;
  /** ISO 3166 country of that city, used to suggest a calculation method. */
  countryCode: string | null;
  /** "City, Country" in English, or a fallback such as coordinates. */
  displayName: string;
  /** "City، Country" in Arabic, when the city has an Arabic name. */
  displayNameAr: string | null;
  /** IANA zone, such as Asia/Riyadh. Prayer times are shown in this zone. */
  timeZone: string;
  /**
   * The phone's own zone when the place was saved, or since then once it came to
   * be on the place's own. Missing when it is not known.
   */
  phoneTimeZone?: string;
  source: 'device' | 'manual';
};

export type CalculationSettings = {
  methodId: CalculationMethodId;
  asrMethod: 'standard' | 'hanafi';
  highLatitudeRule: HighLatitudeRule;
  adjustmentsMinutes: Partial<Record<PrayerName, number>>;
};
