import type { CalculationMethodId, HighLatitudeRule } from '@/features/prayer/domain/methods';
import type { ThemePreference } from '@/theme/theme';

export type Language = 'ar' | 'en';

export type AppSettings = {
  language: Language;
  theme: ThemePreference;
  /** The language step of onboarding is done; after a direction reload it resumes at location. */
  languageConfirmed: boolean;
  onboarded: boolean;
};

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'ar',
  theme: 'system',
  languageConfirmed: false,
  onboarded: false,
};

export type PrayerName = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type UserLocation = {
  latitude: number;
  longitude: number;
  displayName: string;
  /** IANA zone, such as Asia/Riyadh. Prayer times are shown in this zone. */
  timeZone: string;
  source: 'device' | 'manual';
};

export type CalculationSettings = {
  methodId: CalculationMethodId;
  asrMethod: 'standard' | 'hanafi';
  highLatitudeRule: HighLatitudeRule;
  adjustmentsMinutes: Partial<Record<PrayerName, number>>;
};
