import { normalizePreferences } from '@/features/notifications/domain/preferences';
import type { AppSettings, CalculationSettings, UserLocation } from '@/state/settings-types';
import { DEFAULT_SETTINGS } from '@/state/settings-types';

import type { Database } from './types';

type SettingKey = keyof AppSettings;

export async function loadAppSettings(db: Database): Promise<AppSettings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM app_settings',
  );
  const settings: AppSettings = { ...DEFAULT_SETTINGS };
  for (const { key, value } of rows) {
    if (key in settings) {
      try {
        const parsed: unknown = JSON.parse(value);
        (settings as Record<string, unknown>)[key] =
          key === 'notifications' ? normalizePreferences(parsed) : parsed;
      } catch {
        // A value that cannot be read keeps its default.
      }
    }
  }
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
        timeZone: row.time_zone,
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

export async function loadCalculation(db: Database): Promise<CalculationSettings | null> {
  const row = await db.getFirstAsync<CalculationRow>(
    'SELECT method_id, asr_method, high_latitude_rule, adjustments_json FROM prayer_calculation_settings WHERE id = 1',
  );
  if (!row) return null;
  let adjustments: CalculationSettings['adjustmentsMinutes'] = {};
  try {
    adjustments = JSON.parse(row.adjustments_json) as CalculationSettings['adjustmentsMinutes'];
  } catch {
    adjustments = {};
  }
  return {
    methodId: row.method_id as CalculationSettings['methodId'],
    asrMethod: row.asr_method,
    highLatitudeRule: row.high_latitude_rule as CalculationSettings['highLatitudeRule'],
    adjustmentsMinutes: adjustments,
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
