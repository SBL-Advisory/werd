import { deviceTimeZone } from '@/features/location/device-location';
import { usableTimeZone } from '@/features/location/place';
import { normalizePreferences } from '@/features/notifications/domain/preferences';
import { deviceRegion } from '@/features/prayer/domain/default-calculation';
import {
  CALCULATION_METHODS,
  HIGH_LATITUDE_RULES,
  suggestedMethod,
} from '@/features/prayer/domain/methods';
import { PRAYER_NAMES } from '@/features/prayer/domain/prayer-calculation';
import { deviceLanguage } from '@/i18n/device-language';
import type { AppSettings, CalculationSettings, UserLocation } from '@/state/settings-types';
import { DEFAULT_SETTINGS, LANGUAGES } from '@/state/settings-types';
import { THEME_PREFERENCES } from '@/theme/theme';

import type { Database } from './types';

type SettingKey = keyof AppSettings;

/** Names the setting only: a log never holds what the user saved. */
function warnUnreadable(name: string): void {
  console.warn(`The stored ${name} is not one this version can use`);
}

/**
 * The stored value if this version knows it, else undefined. Another version
 * may have written one that this one lacks, and using it would stop the app at
 * every start. A renamed value still needs a migration, or the choice is lost.
 */
function known<T extends string>(values: readonly T[], value: unknown, name: string) {
  const match = values.find((v) => v === value);
  if (match === undefined) warnUnreadable(name);
  return match;
}

/** One stored value, checked where an unknown one would break the app. */
function readSetting(key: SettingKey, value: unknown): unknown {
  switch (key) {
    case 'notifications':
      return normalizePreferences(value);
    case 'theme':
      return known(THEME_PREFERENCES, value, 'theme');
    case 'language':
      return known(LANGUAGES, value, 'language');
    case 'keptMethods':
      return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : undefined;
    default:
      return value;
  }
}

export async function loadAppSettings(db: Database): Promise<AppSettings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM app_settings',
  );
  const saved: Partial<Record<string, unknown>> = {};
  for (const { key, value } of rows) {
    if (!(key in DEFAULT_SETTINGS)) continue;
    try {
      const setting = readSetting(key as SettingKey, JSON.parse(value));
      if (setting !== undefined) saved[key] = setting;
    } catch {
      // A value that cannot be read keeps its default.
      warnUnreadable(key);
    }
  }
  const settings: AppSettings = { ...DEFAULT_SETTINGS, ...saved };
  // Until a language is chosen, the phone's own is offered. Someone who went on
  // in Arabic before Werd did this has no saved language, and stays in Arabic.
  if (!saved.language && !settings.languageConfirmed) settings.language = deviceLanguage();
  return settings;
}

export async function saveAppSetting<K extends SettingKey>(
  db: Database,
  key: K,
  value: AppSettings[K],
): Promise<void> {
  await db.runAsync(
    'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    JSON.stringify(value),
  );
}

type LocationRow = {
  latitude: number;
  longitude: number;
  city_id: number | null;
  country_code: string | null;
  display_name: string;
  display_name_ar: string | null;
  time_zone: string;
  source: 'device' | 'manual';
};

function readTimeZone(stored: string): string {
  const zone = usableTimeZone(stored, deviceTimeZone());
  if (zone !== stored) warnUnreadable('time zone');
  return zone;
}

export async function loadLocation(db: Database): Promise<UserLocation | null> {
  const row = await db.getFirstAsync<LocationRow>(
    `SELECT latitude, longitude, city_id, country_code, display_name, display_name_ar, time_zone, source
     FROM user_location WHERE id = 1`,
  );
  return row
    ? {
        latitude: row.latitude,
        longitude: row.longitude,
        cityId: row.city_id,
        countryCode: row.country_code,
        displayName: row.display_name,
        displayNameAr: row.display_name_ar,
        timeZone: readTimeZone(row.time_zone),
        source: row.source,
      }
    : null;
}

export async function saveLocation(
  db: Database,
  location: UserLocation,
  now = new Date(),
): Promise<void> {
  await db.runAsync(
    `INSERT INTO user_location (id, latitude, longitude, city_id, country_code, display_name,
       display_name_ar, time_zone, source, updated_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET latitude = excluded.latitude, longitude = excluded.longitude,
       city_id = excluded.city_id, country_code = excluded.country_code,
       display_name = excluded.display_name, display_name_ar = excluded.display_name_ar,
       time_zone = excluded.time_zone, source = excluded.source, updated_at = excluded.updated_at`,
    location.latitude,
    location.longitude,
    location.cityId,
    location.countryCode,
    location.displayName,
    location.displayNameAr,
    location.timeZone,
    location.source,
    now.toISOString(),
  );
}

type CalculationRow = {
  method_id: string;
  asr_method: 'standard' | 'hanafi';
  high_latitude_rule: string;
  adjustments_json: string;
};

function readAdjustments(json: string): CalculationSettings['adjustmentsMinutes'] {
  let stored: unknown;
  try {
    stored = JSON.parse(json);
  } catch {
    warnUnreadable('time adjustments');
    return {};
  }
  const minutes = (stored ?? {}) as Record<string, unknown>;
  return Object.fromEntries(
    PRAYER_NAMES.filter((prayer) => typeof minutes[prayer] === 'number').map((prayer) => [
      prayer,
      minutes[prayer],
    ]),
  );
}

export async function loadCalculation(db: Database): Promise<CalculationSettings | null> {
  const row = await db.getFirstAsync<CalculationRow>(
    'SELECT method_id, asr_method, high_latitude_rule, adjustments_json FROM prayer_calculation_settings WHERE id = 1',
  );
  if (!row) return null;
  return {
    methodId:
      known(CALCULATION_METHODS, row.method_id, 'calculation method') ??
      suggestedMethod((await loadLocation(db))?.countryCode ?? deviceRegion()),
    asrMethod: row.asr_method,
    highLatitudeRule:
      known(HIGH_LATITUDE_RULES, row.high_latitude_rule, 'high latitude rule') ?? 'recommended',
    adjustmentsMinutes: readAdjustments(row.adjustments_json),
  };
}

export async function saveCalculation(
  db: Database,
  settings: CalculationSettings,
  now = new Date(),
): Promise<void> {
  await db.runAsync(
    `INSERT INTO prayer_calculation_settings (id, method_id, asr_method, high_latitude_rule, adjustments_json, updated_at)
     VALUES (1, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET method_id = excluded.method_id, asr_method = excluded.asr_method,
       high_latitude_rule = excluded.high_latitude_rule, adjustments_json = excluded.adjustments_json,
       updated_at = excluded.updated_at`,
    settings.methodId,
    settings.asrMethod,
    settings.highLatitudeRule,
    JSON.stringify(settings.adjustmentsMinutes),
    now.toISOString(),
  );
}
