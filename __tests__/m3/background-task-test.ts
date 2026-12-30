import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import { currentVersion, LATEST_VERSION, migrate, MIGRATIONS } from '@/db/migrations';
import { saveAppSetting, saveLocation } from '@/db/settings-repository';
import type { Database } from '@/db/types';
import { registerTopUp, TOP_UP_TASK } from '@/features/notifications/background-task';
import type { UserLocation } from '@/state/settings-types';

import { memoryDatabase } from '../helpers/node-sqlite';

const mockApp = {
  db: null as unknown as Database & { closeAsync: () => Promise<void> },
  syncNotifications: jest.fn(async (_: object) => undefined),
  syncWidgets: jest.fn(async (_: object) => undefined),
};

jest.mock('expo-background-task', () => ({
  BackgroundTaskResult: { Success: 1, Failed: 2 },
  registerTaskAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
  isTaskRegisteredAsync: jest.fn(async () => false),
}));
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => mockApp.db }));
jest.mock('@/features/notifications/sync', () => ({
  syncNotifications: (input: object) => mockApp.syncNotifications(input),
}));
jest.mock('@/features/widgets/sync', () => ({
  syncWidgets: (input: object) => mockApp.syncWidgets(input),
}));

const CAIRO: UserLocation = {
  latitude: 30.0444,
  longitude: 31.2357,
  timeZone: 'Africa/Cairo',
  cityId: null,
  countryCode: 'EG',
  displayName: 'Cairo, Egypt',
  displayNameAr: null,
  source: 'manual',
};

// Defined as the module loads, before anything runs.
const [name, run] = jest.mocked(TaskManager.defineTask).mock.calls[0]!;
const topUp = () => run({} as never);

/** The database an app of this version left behind. */
async function databaseAt(version: number) {
  const closeAsync = jest.fn(async () => undefined);
  mockApp.db = Object.assign(memoryDatabase(), { closeAsync });
  await migrate(
    mockApp.db,
    MIGRATIONS.filter((m) => m.version <= version),
  );
  return mockApp.db;
}

/** The database version of 1.1.9, the first version with alerts in the store. */
const RELEASED_VERSION = 4;

/** The location as that version saved it, without the columns added since. */
function saveOldLocation(db: Database) {
  return db.runAsync(
    `INSERT INTO user_location (id, latitude, longitude, city_id, country_code, display_name,
       display_name_ar, time_zone, source, updated_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, '2026-12-01T00:00:00Z')`,
    CAIRO.latitude,
    CAIRO.longitude,
    CAIRO.cityId,
    CAIRO.countryCode,
    CAIRO.displayName,
    CAIRO.displayNameAr,
    CAIRO.timeZone,
    CAIRO.source,
  );
}

let warn: jest.SpyInstance;
beforeEach(() => {
  mockApp.syncNotifications.mockReset().mockResolvedValue(undefined);
  mockApp.syncWidgets.mockReset().mockResolvedValue(undefined);
  warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('the background top-up', () => {
  it.each([
    ['at the latest version', LATEST_VERSION],
    ['before the first start after an update from version 1.1.9', RELEASED_VERSION],
  ])('plans the alerts and the widgets %s', async (_, version) => {
    const db = await databaseAt(version);
    if (version === LATEST_VERSION) await saveLocation(db, CAIRO);
    else await saveOldLocation(db);
    await saveAppSetting(db, 'onboarded', true);
    await saveAppSetting(db, 'language', 'en');
    await saveAppSetting(db, 'hijriAdjustment', 1);
    expect(await topUp()).toBe(BackgroundTask.BackgroundTaskResult.Success);
    const location = expect.objectContaining(CAIRO);
    const calculation = expect.objectContaining({ methodId: 'Egyptian' });
    expect(mockApp.syncNotifications).toHaveBeenCalledWith(
      expect.objectContaining({ location, calculation, language: 'en' }),
    );
    expect(mockApp.syncWidgets).toHaveBeenCalledWith(
      expect.objectContaining({ location, calculation, hijriAdjustment: 1 }),
    );
    expect(await currentVersion(db)).toBe(LATEST_VERSION);
    expect(mockApp.db.closeAsync).toHaveBeenCalledTimes(1);
  });

  it('plans nothing before onboarding is done', async () => {
    await databaseAt(LATEST_VERSION);
    expect(await topUp()).toBe(BackgroundTask.BackgroundTaskResult.Success);
    expect(mockApp.syncNotifications).not.toHaveBeenCalled();
    expect(mockApp.syncWidgets).not.toHaveBeenCalled();
  });

  it.each([
    ['alerts', mockApp.syncNotifications, mockApp.syncWidgets],
    ['widgets', mockApp.syncWidgets, mockApp.syncNotifications],
  ])('says so when the %s fail, and does the other all the same', async (_, failing, other) => {
    const db = await databaseAt(LATEST_VERSION);
    await saveAppSetting(db, 'onboarded', true);
    let done = false;
    failing.mockRejectedValue(new Error('no'));
    other.mockImplementation(async () => {
      await new Promise((resolve) => setImmediate(resolve));
      done = true;
    });
    expect(await topUp()).toBe(BackgroundTask.BackgroundTaskResult.Failed);
    expect(done).toBe(true);
    expect(warn).toHaveBeenCalled();
    expect(mockApp.db.closeAsync).toHaveBeenCalledTimes(1);
  });

  it('is registered once, for twice a day', async () => {
    expect(name).toBe(TOP_UP_TASK);
    await registerTopUp();
    expect(BackgroundTask.registerTaskAsync).toHaveBeenCalledWith(TOP_UP_TASK, {
      minimumInterval: 12 * 60,
    });
    jest.mocked(TaskManager.isTaskRegisteredAsync).mockResolvedValueOnce(true);
    await registerTopUp();
    expect(BackgroundTask.registerTaskAsync).toHaveBeenCalledTimes(1);
  });
});
