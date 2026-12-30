import { defineTask } from 'expo-task-manager';

import { saveAppSetting, saveLocation } from '@/db/settings-repository';
import { TOP_UP_TASK } from '@/features/notifications/background-task';
import { syncNotifications } from '@/features/notifications/sync';
import { syncWidgets } from '@/features/widgets/sync';

import { newDatabase } from '../helpers/whole-app';

let mockHour24 = false;
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('expo-background-task', () => ({
  BackgroundTaskResult: { Success: 'success', Failed: 'failed' },
}));
jest.mock('expo-sqlite', () => jest.requireActual('../helpers/whole-app').sqliteMock);
jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: 'Asia/Riyadh', uses24hourClock: mockHour24 }],
  getLocales: () => [{ languageCode: 'en', regionCode: 'SA' }],
}));
jest.mock('@/features/notifications/sync', () => ({ syncNotifications: jest.fn() }));
jest.mock('@/features/widgets/sync', () => ({ syncWidgets: jest.fn() }));

// Registered once, when the file is loaded.
const [name, topUp] = jest.mocked(defineTask).mock.calls[0] as unknown as [
  string,
  () => Promise<unknown>,
];

it.each([true, false])('the daily task writes times on the clock of the phone: %s', async (on) => {
  expect(name).toBe(TOP_UP_TASK);
  mockHour24 = on;
  const db = await newDatabase({ closeAsync: async () => {} } as object);
  await saveAppSetting(db, 'onboarded', true);
  await saveLocation(db, {
    latitude: 24.69,
    longitude: 46.72,
    cityId: null,
    countryCode: 'SA',
    displayName: 'Riyadh',
    displayNameAr: null,
    timeZone: 'Asia/Riyadh',
    source: 'manual',
  });
  expect(await topUp()).toBe('success');
  for (const sync of [syncNotifications, syncWidgets]) {
    expect(sync).toHaveBeenLastCalledWith(expect.objectContaining({ hour24: on }));
  }
});
