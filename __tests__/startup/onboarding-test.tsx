import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { loadAppSettings, loadCalculation, saveAppSetting } from '@/db/settings-repository';
import type { Database } from '@/db/types';
import { en } from '@/i18n/en';
import { useSettings } from '@/state/settings-store';
import type { UserLocation } from '@/state/settings-types';

import { openApp, pathname } from '../helpers/open-app';
import { syncMock } from '../helpers/quiet-platform';
import { newDatabase } from '../helpers/whole-app';

// The test phone is set to English (United States), whose suggestion is North America.
jest.mock('expo-sqlite', () => jest.requireActual('../helpers/whole-app').sqliteMock);
jest.mock('expo-notifications', () => jest.requireActual('../helpers/fake-notifications'));
jest.mock('@/features/azkar/content', () => {
  return jest.requireActual('../helpers/azkar-fixture').contentMock;
});
jest.mock('expo-splash-screen', () => jest.requireActual('../helpers/quiet-platform').splashMock);
jest.mock('@/features/notifications/platform', () => {
  return jest.requireActual('../helpers/quiet-platform').platformMock;
});
jest.mock('@/features/notifications/sync', () => {
  return jest.requireActual('../helpers/quiet-platform').syncMock;
});
jest.mock('@/features/notifications/background-task', () => ({ registerTopUp: async () => {} }));
jest.mock('@/features/notifications/use-notification-route', () => ({
  useNotificationRoute: () => {},
}));

const cairo: UserLocation = {
  latitude: 30.06,
  longitude: 31.25,
  cityId: null,
  countryCode: 'EG',
  displayName: 'Cairo, Egypt',
  displayNameAr: null,
  timeZone: 'Africa/Cairo',
  source: 'manual',
};

let db: Database;

/** Presses the last control with this name: earlier steps stay mounted under the current one. */
const press = async (role: 'button' | 'radio', name: string) => {
  await fireEvent.press(screen.getAllByRole(role, { name }).at(-1)!);
};
const reaches = (path: string) => waitFor(() => expect(pathname()).toBe(path));
const setLocation = (location: UserLocation) =>
  act(async () => useSettings.getState().setLocation(location));

async function reachMethodStep(location?: UserLocation) {
  await openApp();
  await reaches('/onboarding');
  await press('button', en.onboarding.continue);
  await reaches('/onboarding/location');
  if (location) await setLocation(location);
  await press('button', location ? en.onboarding.continue : en.onboarding.skipLocation);
  await reaches('/onboarding/method');
}

async function finishMethodStep() {
  await press('button', en.onboarding.continue);
  await reaches('/onboarding/notifications');
}

beforeEach(async () => {
  syncMock.syncNotifications.mockClear();
  db = await newDatabase();
});

it('saves the language on Continue, so the phone cannot change it later', async () => {
  await openApp();
  await reaches('/onboarding');
  await press('button', en.onboarding.continue);
  await reaches('/onboarding/location');
  expect(await db.getFirstAsync("SELECT value FROM app_settings WHERE key = 'language'")).toEqual(
    expect.objectContaining({ value: '"en"' }),
  );
});

describe('the method step', () => {
  it('does not save an untouched guess without a location', async () => {
    await reachMethodStep();
    await finishMethodStep();
    expect(await loadCalculation(db)).toBeNull();
    expect(useSettings.getState().calculation).toBeNull();
  });

  it("saves the country's suggestion with a location", async () => {
    await reachMethodStep(cairo);
    await finishMethodStep();
    expect((await loadCalculation(db))?.methodId).toBe('Egyptian');
    expect(useSettings.getState().keptMethods).toEqual([]);
  });

  // As for a position far from every city, or across a border from the nearest one.
  it('does not save an untouched guess for a location without a country', async () => {
    await reachMethodStep({ ...cairo, countryCode: null, source: 'device' });
    await finishMethodStep();
    expect(await loadCalculation(db)).toBeNull();
  });

  it('follows a location that arrives late, even after the Asr time is picked', async () => {
    await reachMethodStep();
    await press('radio', en.asr.hanafi);
    await setLocation(cairo);
    await finishMethodStep();
    expect(await loadCalculation(db)).toMatchObject({ methodId: 'Egyptian', asrMethod: 'hanafi' });
  });

  it('saves a method picked without a location, to be asked about once the city is set', async () => {
    await reachMethodStep();
    await press('radio', en.methods.Karachi);
    await finishMethodStep();
    expect((await loadCalculation(db))?.methodId).toBe('Karachi');
    expect(useSettings.getState().keptMethods).toEqual([]);
  });

  it('does not ask again about a method picked with the city known', async () => {
    await reachMethodStep(cairo);
    await press('radio', en.methods.Karachi);
    await finishMethodStep();
    expect((await loadCalculation(db))?.methodId).toBe('Karachi');
    expect((await loadAppSettings(db)).keptMethods).toEqual(['EG:Karachi']);
  });
});

describe('the notifications step', () => {
  it('sets the alerts as soon as it says that notifications are on, and stays open', async () => {
    await reachMethodStep(cairo);
    await finishMethodStep();
    expect(syncMock.syncNotifications).not.toHaveBeenCalled();
    await press('button', en.notifications.turnOn);
    await waitFor(() => expect(syncMock.syncNotifications).toHaveBeenCalled());
    expect(screen.getByText(en.notifications.turnedOn)).toBeTruthy();
    expect(pathname()).toBe('/onboarding/notifications');
    expect((await loadAppSettings(db)).onboarded).toBe(true);

    await press('button', en.onboarding.finish);
    await reaches('/');
  });

  it('sets nothing for someone who chooses not now, until they are done', async () => {
    await reachMethodStep(cairo);
    await finishMethodStep();
    expect((await loadAppSettings(db)).onboarded).toBe(false);
    await press('button', en.notifications.notNow);
    await reaches('/');
    expect((await loadAppSettings(db)).onboarded).toBe(true);
  });

  it('still finishes with Start when the early save fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    await reachMethodStep(cairo);
    await finishMethodStep();
    const { runAsync } = db;
    let failures = 1;
    db.runAsync = async (source, ...params) => {
      if (params[0] === 'onboarded' && failures-- > 0) throw new Error('busy');
      return runAsync(source, ...params);
    };
    await press('button', en.notifications.turnOn);
    await waitFor(() => expect(screen.getByText(en.notifications.turnedOn)).toBeTruthy());
    expect(useSettings.getState().onboarded).toBe(false);
    await press('button', en.onboarding.finish);
    await reaches('/');
    jest.restoreAllMocks();
  });
});

it('resumes at the location step once the language is chosen', async () => {
  await saveAppSetting(db, 'languageConfirmed', true);
  await saveAppSetting(db, 'language', 'en');
  await openApp();
  await reaches('/onboarding/location');
});
