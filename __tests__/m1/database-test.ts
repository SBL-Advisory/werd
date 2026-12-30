/**
 * @jest-environment node
 */
import { LATEST_VERSION, MIGRATIONS, currentVersion, migrate, migrateOnce } from '@/db/migrations';
import {
  loadAppSettings,
  loadCalculation,
  loadLocation,
  saveAppSetting,
  saveCalculation,
  saveLocation,
} from '@/db/settings-repository';
import { DEFAULT_SETTINGS } from '@/state/settings-types';

import { memoryDatabase } from '../helpers/node-sqlite';

describe('migrations', () => {
  it('bring a new database to the latest version', async () => {
    const db = memoryDatabase();
    expect(await migrate(db)).toBe(LATEST_VERSION);
    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
    );
    expect(tables.map((t) => t.name)).toEqual([
      'app_settings',
      'azkar_progress',
      'favorites',
      'my_werd',
      'prayer_calculation_settings',
      'user_location',
    ]);
  });

  it('can run again without changing anything', async () => {
    const db = memoryDatabase();
    await migrate(db);
    await saveAppSetting(db, 'theme', 'dark');
    expect(await migrate(db)).toBe(LATEST_VERSION);
    expect((await loadAppSettings(db)).theme).toBe('dark');
  });

  it('keep a location saved before version 2, with no city', async () => {
    const db = memoryDatabase();
    await migrate(db, MIGRATIONS.slice(0, 1));
    await db.runAsync(
      "INSERT INTO user_location (id, latitude, longitude, display_name, time_zone, source, updated_at) VALUES (1, 1, 2, 'Old', 'UTC', 'manual', 'now')",
    );
    await migrate(db);
    expect(await loadLocation(db)).toEqual({
      latitude: 1,
      longitude: 2,
      cityId: null,
      countryCode: null,
      displayName: 'Old',
      displayNameAr: null,
      timeZone: 'UTC',
      source: 'manual',
    });
  });

  it("make a widget colour saved before version 4 the app's colour", async () => {
    const db = memoryDatabase();
    await migrate(db, MIGRATIONS.slice(0, 3));
    await db.runAsync(`INSERT INTO app_settings (key, value) VALUES ('widgetColor', '"plum"')`);
    await migrate(db);
    expect((await loadAppSettings(db)).color).toBe('plum');
  });

  it('are numbered 1, 2, 3 without gaps', () => {
    expect(MIGRATIONS.map((m) => m.version)).toEqual(MIGRATIONS.map((_, i) => i + 1));
  });

  it('refuse a database from a newer app version', async () => {
    const db = memoryDatabase();
    await db.execAsync(`PRAGMA user_version = ${LATEST_VERSION + 1}`);
    await expect(migrate(db)).rejects.toThrow('newer than this app');
  });

  it('roll back a failing migration and keep the old version', async () => {
    const db = memoryDatabase();
    await migrate(db);
    const broken = [
      ...MIGRATIONS,
      {
        version: LATEST_VERSION + 1,
        description: 'first statement succeeds, second fails',
        sql: 'CREATE TABLE partial (a); CREATE TABLE x (;',
      },
    ];
    await expect(migrate(db, broken)).rejects.toThrow();
    expect(await currentVersion(db)).toBe(LATEST_VERSION);
    const partial = await db.getFirstAsync(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'partial'",
    );
    expect(partial).toBeNull();
  });
});

describe('migrateOnce', () => {
  /** Real databases answer later, which lets two migrations run into each other. */
  function slow(db: ReturnType<typeof memoryDatabase>) {
    const wait = () => new Promise((resolve) => setImmediate(resolve));
    const { execAsync, getFirstAsync } = db;
    db.execAsync = (sql) => wait().then(() => execAsync(sql));
    db.getFirstAsync = (sql, ...params) =>
      wait().then(() => getFirstAsync(sql, ...params)) as never;
    return db;
  }

  it('lets the app and the background task ask at the same time', async () => {
    const db = slow(memoryDatabase());
    expect(await Promise.all([migrateOnce(db), migrateOnce(db)])).toEqual([
      LATEST_VERSION,
      LATEST_VERSION,
    ]);
  });

  it('tries again after a failure', async () => {
    const db = memoryDatabase();
    const { execAsync } = db;
    db.execAsync = async () => {
      throw new Error('disk full');
    };
    const failing = migrateOnce(db);
    await expect(failing).rejects.toThrow('disk full');
    db.execAsync = execAsync;
    expect(await migrateOnce(db)).toBe(LATEST_VERSION);
  });
});

describe('settings repository', () => {
  it('returns defaults for a new database and saves changes', async () => {
    const db = memoryDatabase();
    await migrate(db);
    // The language is the test phone's, English, until one is chosen.
    expect(await loadAppSettings(db)).toEqual({ ...DEFAULT_SETTINGS, language: 'en' });
    await saveAppSetting(db, 'language', 'en');
    await saveAppSetting(db, 'onboarded', true);
    await saveAppSetting(db, 'language', 'ar');
    expect(await loadAppSettings(db)).toEqual({
      ...DEFAULT_SETTINGS,
      language: 'ar',
      onboarded: true,
    });
  });

  it('keeps the default for a value it cannot read', async () => {
    const db = memoryDatabase();
    await migrate(db);
    await db.runAsync("INSERT INTO app_settings (key, value) VALUES ('theme', 'not json')");
    expect((await loadAppSettings(db)).theme).toBe('system');
  });

  it('saves and replaces the single location', async () => {
    const db = memoryDatabase();
    await migrate(db);
    expect(await loadLocation(db)).toBeNull();
    const first = {
      latitude: 21.4225,
      longitude: 39.8262,
      cityId: 104515,
      countryCode: 'SA',
      displayName: 'A',
      displayNameAr: 'أ',
      timeZone: 'Asia/Riyadh',
      source: 'device' as const,
    };
    await saveLocation(db, first);
    const second = {
      ...first,
      cityId: null,
      countryCode: null,
      displayName: 'B',
      displayNameAr: null,
      source: 'manual' as const,
    };
    await saveLocation(db, second);
    expect(await loadLocation(db)).toEqual(second);
  });

  it('saves calculation settings with adjustments', async () => {
    const db = memoryDatabase();
    await migrate(db);
    const settings = {
      methodId: 'UmmAlQura' as const,
      asrMethod: 'hanafi' as const,
      highLatitudeRule: 'recommended' as const,
      adjustmentsMinutes: { fajr: 2, isha: -1 },
    };
    await saveCalculation(db, settings);
    expect(await loadCalculation(db)).toEqual(settings);
  });

  it('rejects values outside the allowed set', async () => {
    const db = memoryDatabase();
    await migrate(db);
    await expect(
      db.runAsync(
        "INSERT INTO user_location (id, latitude, longitude, display_name, time_zone, source, updated_at) VALUES (1, 0, 0, 'x', 'UTC', 'guess', 'now')",
      ),
    ).rejects.toThrow();
  });
});
