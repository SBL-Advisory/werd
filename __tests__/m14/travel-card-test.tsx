import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import * as Location from 'expo-location';
import { router } from 'expo-router';

import {
  loadAppSettings,
  loadCalculation,
  loadLocation,
  saveAppSetting,
  saveCalculation,
  saveLocation,
} from '@/db/settings-repository';
import type { Database } from '@/db/types';
import { en } from '@/i18n/en';
import { useSettings } from '@/state/settings-store';
import type { UserLocation } from '@/state/settings-types';

import { openApp, pathname } from '../helpers/open-app';
import { newDatabase } from '../helpers/whole-app';

let mockPhoneZone = 'Africa/Cairo';
jest.mock('expo-localization', () => ({
  ...jest.requireActual('expo-localization'),
  getCalendars: () => [{ timeZone: mockPhoneZone }],
  getLocales: () => [{ languageCode: 'en', regionCode: 'EG' }],
}));
jest.mock('expo-location', () => ({
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied' },
  Accuracy: { High: 4, Highest: 5 },
  requestForegroundPermissionsAsync: async () => ({ status: 'granted', granted: true }),
  getForegroundPermissionsAsync: async () => ({ status: 'granted', granted: true }),
  hasServicesEnabledAsync: async () => true,
  getCurrentPositionAsync: jest.fn(),
  watchPositionAsync: async () => ({ remove: () => {} }),
}));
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

const position = Location.getCurrentPositionAsync as jest.Mock;

const cairo: UserLocation = {
  latitude: 30.06,
  longitude: 31.25,
  cityId: 360630,
  countryCode: 'EG',
  displayName: 'Cairo, Egypt',
  displayNameAr: null,
  timeZone: 'Africa/Cairo',
  phoneTimeZone: 'Africa/Cairo',
  source: 'manual',
};

let db: Database;

/** Opens the app with this place saved and the phone on this zone. */
async function openIn(phoneZone: string, location: UserLocation | null = cairo) {
  mockPhoneZone = phoneZone;
  if (location) await saveLocation(db, location);
  await openApp();
  await waitFor(() => expect(pathname()).toBe('/'));
}

/** The phone's zone changes while Werd is open. */
async function phoneGoesTo(zone: string) {
  mockPhoneZone = zone;
  await act(async () => jest.advanceTimersByTime(60_000));
}

/** Goes to a tab. Only the tab in view is drawn here, as the test has no layout. */
async function go(path: '/' | '/prayer' | '/qibla' | '/settings') {
  await act(async () => router.navigate(path));
  await waitFor(() => expect(pathname()).toBe(path));
}

/** Whether the question is there, in full or as the one line that Qibla has room for. */
const asked = () =>
  (screen.queryByText(en.travel.title) ?? screen.queryByText(en.travel.short)) !== null;
const askedAboutMethod = () => screen.queryByText(en.methodOffer.title) !== null;
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(async () => {
  position
    .mockReset()
    .mockResolvedValue({ coords: { latitude: 21.42, longitude: 39.83, accuracy: 5 } });
  db = await newDatabase();
  await saveAppSetting(db, 'language', 'en');
  await saveAppSetting(db, 'languageConfirmed', true);
  await saveAppSetting(db, 'onboarded', true);
  await saveCalculation(db, {
    methodId: 'Egyptian',
    asrMethod: 'standard',
    highLatitudeRule: 'recommended',
    adjustmentsMinutes: {},
  });
});

it('shows nothing at home', async () => {
  await openIn('Africa/Cairo');
  expect(asked()).toBe(false);
});

describe('with Cairo saved and the phone on the time of Makkah', () => {
  it('asks on Home, Prayer and Qibla, and changes nothing by itself', async () => {
    await openIn('Asia/Riyadh');
    expect(
      screen.getByText(/changed to Asia\/Riyadh.*still those of Cairo, Egypt/),
    ).toBeOnTheScreen();
    for (const tab of ['/prayer', '/qibla'] as const) {
      await go(tab);
      expect(asked()).toBe(true);
    }
    expect(useSettings.getState().location).toEqual(cairo);
  });

  it('asks about the method only after the new place is set, and then about the right one', async () => {
    await openIn('Asia/Riyadh');
    expect(askedAboutMethod()).toBe(false);
    await press(en.onboarding.useDeviceLocation);
    await waitFor(() => expect(asked()).toBe(false));
    expect((await loadLocation(db))?.displayName).toBe('Mecca, Saudi Arabia');
    expect(askedAboutMethod()).toBe(true);
    await go('/prayer');
    expect(askedAboutMethod()).toBe(true);
    await press(en.methodOffer.change);
    await waitFor(() => expect(askedAboutMethod()).toBe(false));
    expect((await loadCalculation(db))?.methodId).toBe('UmmAlQura');
  });

  it.each(['/', '/prayer'] as const)('shows one question at a time on %s', async (tab) => {
    await saveCalculation(db, { ...(await loadCalculation(db))!, methodId: 'NorthAmerica' });
    await openIn('Asia/Riyadh');
    await go(tab);
    expect([asked(), askedAboutMethod()]).toEqual([true, false]);
    await press(en.travel.keep);
    await waitFor(() => expect([asked(), askedAboutMethod()]).toEqual([false, true]));
  });

  it('remembers that the place is kept, and drops a position that comes after that', async () => {
    let find = (_: object) => {};
    position.mockReturnValue(new Promise((resolve) => (find = resolve)));
    await openIn('Asia/Riyadh');
    await press(en.onboarding.useDeviceLocation);
    await press(en.travel.keep);
    await waitFor(() => expect(asked()).toBe(false));
    await act(async () => find({ coords: { latitude: 21.42, longitude: 39.83 } }));
    expect(useSettings.getState().location).toEqual(cairo);
    expect((await loadAppSettings(db)).keptInZone).toBe('Asia/Riyadh');
    await go('/qibla');
    expect(asked()).toBe(false);
  });

  it('asks again on the next flight, and on the next trip', async () => {
    await openIn('Asia/Qatar');
    await press(en.travel.keep);
    await waitFor(() => expect(asked()).toBe(false));
    await phoneGoesTo('Asia/Riyadh');
    await waitFor(() => expect(asked()).toBe(true));
    await press(en.travel.keep);
    await waitFor(() => expect(asked()).toBe(false));
    await phoneGoesTo('Africa/Cairo');
    await waitFor(() => expect(useSettings.getState().keptInZone).toBeNull());
    expect((await loadAppSettings(db)).keptInZone).toBeNull();
    expect(asked()).toBe(false);
    await phoneGoesTo('Asia/Riyadh');
    await waitFor(() => expect(asked()).toBe(true));
  });

  it('opens on Qibla from one line, to leave room for the dial', async () => {
    await openIn('Asia/Riyadh');
    await go('/qibla');
    expect(screen.queryByRole('button', { name: en.travel.keep })).toBeNull();
    await press(en.travel.short);
    await press(en.travel.keep);
    await waitFor(() => expect(asked()).toBe(false));
  });
});

describe('near a border', () => {
  const at = (cityId: number, timeZone: string, latitude: number, longitude: number) => ({
    ...cairo,
    ...{ cityId, countryCode: null, displayName: 'Home', latitude, longitude },
    ...{ timeZone, phoneTimeZone: timeZone },
  });
  const basel = at(2661604, 'Europe/Zurich', 47.56, 7.59);
  const kuwait = at(285787, 'Asia/Kuwait', 29.37, 47.98);
  const keep = async () => {
    await waitFor(() => expect(asked()).toBe(true));
    await press(en.travel.keep);
    await waitFor(() => expect(asked()).toBe(false));
  };

  it('asks in Basel once for each country, until another place is saved', async () => {
    await openIn('Europe/Paris', basel);
    await keep();
    for (const zone of ['Europe/Zurich', 'Europe/Paris', 'Europe/Zurich', 'Europe/Paris']) {
      await phoneGoesTo(zone);
      expect(asked()).toBe(false);
    }
    await phoneGoesTo('Europe/Berlin');
    await keep();
    await phoneGoesTo('Europe/Paris');
    expect(asked()).toBe(false);
    expect((await loadAppSettings(db)).keptNearbyZones).toEqual(['Europe/Paris', 'Europe/Berlin']);
    await act(async () => useSettings.getState().setLocation(basel));
    expect((await loadAppSettings(db)).keptNearbyZones).toEqual([]);
    expect(asked()).toBe(true);
  });

  it('asks on every trip from Kuwait to Riyadh', async () => {
    await openIn('Asia/Riyadh', kuwait);
    for (let trip = 0; trip < 3; trip++) {
      await keep();
      await phoneGoesTo('Asia/Kuwait');
      await waitFor(() => expect(useSettings.getState().keptInZone).toBeNull());
      expect(asked()).toBe(false);
      await phoneGoesTo('Asia/Riyadh');
    }
    await waitFor(() => expect(asked()).toBe(true));
    expect(useSettings.getState().keptNearbyZones).toEqual([]);
  });
});

// Dubai is an hour or two ahead of Cairo, whatever the day this runs.
describe("the phone's time zone", () => {
  const onDubaiTime = { ...cairo, timeZone: 'Asia/Dubai', phoneTimeZone: 'Asia/Dubai' };

  it('is not offered with the question, which points to the settings instead', async () => {
    await openIn('Asia/Dubai');
    expect(screen.getByText(en.travel.wrongClock)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: en.travel.usePhoneZone })).toBeNull();
  });

  it('can be used from the settings for the city, which stays', async () => {
    await openIn('Asia/Dubai');
    await go('/settings');
    expect(screen.getByText(/Not for a journey: if you are in Cairo, Egypt/)).toBeOnTheScreen();
    expect(screen.getByText(en.location.wrongHours)).toBeOnTheScreen();
    await press(en.travel.usePhoneZone);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: en.travel.usePhoneZone })).toBeNull(),
    );
    expect(await loadLocation(db)).toEqual(onDubaiTime);
    await go('/');
    expect(asked()).toBe(false);
  });

  it("gives way to the city's own once the phone is back on it", async () => {
    await openIn('Africa/Cairo', onDubaiTime);
    expect(screen.getByText(en.travel.ownZoneTitle)).toBeOnTheScreen();
    // To keep the place as it is would leave it an hour or two off for good.
    expect(screen.queryByRole('button', { name: en.travel.keep })).toBeNull();
    await go('/qibla');
    // The folded line asks the same question, not where the user is.
    expect(screen.queryByText(en.travel.short)).toBeNull();
    await press(en.travel.ownZoneTitle);
    await press(en.travel.useOwnZone);
    await waitFor(() => expect(screen.queryByText(en.travel.ownZoneTitle)).toBeNull());
    expect(await loadLocation(db)).toEqual(cairo);
  });
});

it('remembers that the phone reached a place chosen before leaving', async () => {
  // Makkah was chosen in Cairo; the phone is there now.
  await openIn('Asia/Riyadh', {
    ...cairo,
    cityId: 104515,
    countryCode: 'SA',
    displayName: 'Mecca, Saudi Arabia',
    timeZone: 'Asia/Riyadh',
  });
  expect(asked()).toBe(false);
  await waitFor(() => expect(useSettings.getState().location?.phoneTimeZone).toBe('Asia/Riyadh'));
  expect((await loadLocation(db))?.phoneTimeZone).toBe('Asia/Riyadh');
});

it.each(['/', '/qibla'] as const)('sets the location in place on %s', async (tab) => {
  await openIn('Asia/Riyadh', null);
  await go(tab);
  expect(screen.getByRole('button', { name: en.location.chooseCity })).toBeOnTheScreen();
  await press(en.onboarding.useDeviceLocation);
  await waitFor(() => expect(useSettings.getState().location?.countryCode).toBe('SA'));
  expect(pathname()).toBe(tab);
});
