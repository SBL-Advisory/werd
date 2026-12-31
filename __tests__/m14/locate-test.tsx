import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native';

import NotificationsStep from '@/app/onboarding/notifications';
import { migrate } from '@/db/migrations';
import { loadLocation } from '@/db/settings-repository';
import type { Database } from '@/db/types';
import { LocationActions } from '@/features/location/components/location-actions';
import { readyI18n } from '@/i18n';
import { en } from '@/i18n/en';
import { attachDatabase, useSettings } from '@/state/settings-store';
import { DEFAULT_SETTINGS, type UserLocation } from '@/state/settings-types';

import { memoryDatabase } from '../helpers/node-sqlite';

const mockPush = jest.fn();
const mockRouter = { push: mockPush, replace: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: 'Asia/Riyadh' }],
  getLocales: () => [],
}));
jest.mock('expo-location', () => ({
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied' },
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
}));
const mockAskNotifications = jest.fn();
jest.mock('expo-notifications', () => ({
  getAllScheduledNotificationsAsync: async () => [],
}));
jest.mock('@/features/notifications/platform', () => ({
  notificationPermission: async () => 'askable',
  exactTimingAllowed: async () => true,
  requestNotificationPermission: () => mockAskNotifications(),
}));
jest.mock('@/features/notifications/sync', () => ({ onSynced: () => () => {} }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual<typeof import('react-native')>('react-native').View,
}));

const ask = Location.requestForegroundPermissionsAsync as jest.Mock;
const readPermission = Location.getForegroundPermissionsAsync as jest.Mock;
const position = Location.getCurrentPositionAsync as jest.Mock;
const services = Location.hasServicesEnabledAsync as jest.Mock;

const GRANTED = { status: 'granted', granted: true, canAskAgain: true };
const BLOCKED = { status: 'denied', granted: false, canAskAgain: false };
const MAKKAH = { coords: { latitude: 21.42, longitude: 39.83 } };

const cairo: UserLocation = {
  latitude: 30.06,
  longitude: 31.25,
  cityId: 360630,
  countryCode: 'EG',
  displayName: 'Cairo, Egypt',
  displayNameAr: null,
  timeZone: 'Africa/Cairo',
  source: 'manual',
};

// Loading the screens takes long on a busy machine.
jest.setTimeout(60_000);

let db: Database;
const listeners = new Set<(state: AppStateStatus) => void>();
const spoken = () => (AccessibilityInfo.announceForAccessibility as jest.Mock).mock.calls.flat();
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const saved = () => useSettings.getState().location;
const chooseCairo = () => act(async () => useSettings.getState().setLocation(cairo));
const comeBack = () =>
  act(async () => {
    listeners.forEach((listener) => listener('background'));
    listeners.forEach((listener) => listener('active'));
  });

/** A position that comes, or fails, when the test says so. */
function slowPosition() {
  let find = (_: typeof MAKKAH) => {};
  let fail = (_: Error) => {};
  position.mockReturnValueOnce(
    new Promise((resolve, reject) => {
      find = resolve;
      fail = reject;
    }),
  );
  return {
    find: () => act(async () => find(MAKKAH)),
    fail: () => act(async () => fail(new Error('no fix'))),
  };
}

beforeEach(async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const change = listener as (state: AppStateStatus) => void;
    listeners.add(change);
    return { remove: () => listeners.delete(change) } as unknown as ReturnType<
      typeof AppState.addEventListener
    >;
  });
  (AccessibilityInfo.announceForAccessibility as jest.Mock).mockClear();
  mockPush.mockClear();
  ask.mockReset().mockResolvedValue(GRANTED);
  readPermission.mockReset().mockResolvedValue(GRANTED);
  position.mockReset().mockResolvedValue(MAKKAH);
  services.mockReset().mockResolvedValue(true);
  await readyI18n('en');
  db = memoryDatabase();
  await migrate(db);
  attachDatabase(db);
  useSettings.setState({ ...DEFAULT_SETTINGS, language: 'en', location: null, calculation: null });
});
afterEach(() => jest.restoreAllMocks());

describe('while the position is being read', () => {
  it('says so in words, and a city can still be chosen', async () => {
    slowPosition();
    await render(<LocationActions />);
    await press(en.onboarding.useDeviceLocation);
    expect(screen.getByText(en.onboarding.locating)).toBeTruthy();
    await press(en.location.chooseCity);
    expect(mockPush).toHaveBeenCalledWith('/location-search');
    expect(screen.queryByText(en.onboarding.locating)).toBeNull();
  });

  it('drops the position once the user has gone on to choose a city', async () => {
    const { find } = slowPosition();
    await render(<LocationActions />);
    await press(en.onboarding.useDeviceLocation);
    await press(en.location.chooseCity);
    await find();
    expect(saved()).toBeNull();
    expect(spoken()).toEqual([]);
  });

  it('never replaces a city chosen on another screen', async () => {
    const { find } = slowPosition();
    await render(<LocationActions />);
    await press(en.onboarding.useDeviceLocation);
    await chooseCairo();
    await find();
    expect(saved()).toEqual(cairo);
    expect((await loadLocation(db))?.displayName).toBe('Cairo, Egypt');
    expect(screen.getByRole('button', { name: en.onboarding.useDeviceLocation })).toBeEnabled();
  });

  it('never replaces a city that is just being saved', async () => {
    const { find } = slowPosition();
    await render(<LocationActions />);
    await press(en.onboarding.useDeviceLocation);
    let store = () => {};
    const { runAsync } = db;
    db.runAsync = async (...args) => {
      await new Promise<void>((resolve) => (store = resolve));
      return runAsync(...args);
    };
    let choosing = Promise.resolve();
    await act(async () => {
      choosing = useSettings.getState().setLocation(cairo);
    });
    await find();
    await act(async () => {
      store();
      await choosing;
    });
    expect(saved()).toEqual(cairo);
  });

  it('says nothing about a failure that comes after another choice', async () => {
    const { fail } = slowPosition();
    await render(<LocationActions />);
    await press(en.onboarding.useDeviceLocation);
    await chooseCairo();
    await fail();
    expect(screen.queryByText(en.onboarding.locationFailed)).toBeNull();
  });

  it('lets a second attempt go on when the first one ends', async () => {
    const first = slowPosition();
    const second = slowPosition();
    await render(<LocationActions />);
    await press(en.onboarding.useDeviceLocation);
    await press(en.location.chooseCity);
    await press(en.onboarding.useDeviceLocation);
    await first.fail();
    expect(screen.getByText(en.onboarding.locating)).toBeTruthy();
    await second.find();
    expect(saved()?.countryCode).toBe('SA');
  });
});

describe('a lookup that fails', () => {
  it('blames the location services only when they are off', async () => {
    position.mockRejectedValue(new Error('no fix'));
    await render(<LocationActions />);
    await press(en.onboarding.useDeviceLocation);
    expect(screen.getByText(en.onboarding.locationFailed)).toBeTruthy();
    services.mockResolvedValue(false);
    await press(en.onboarding.useDeviceLocation);
    expect(screen.getByText(en.onboarding.locationServicesOff)).toBeTruthy();
    expect(screen.queryByText(en.onboarding.locationFailed)).toBeNull();
    // They were turned on in the system settings.
    services.mockResolvedValue(true);
    await comeBack();
    expect(screen.queryByText(en.onboarding.locationServicesOff)).toBeNull();
  });

  it('is no longer shown once a city is saved', async () => {
    ask.mockResolvedValue({ status: 'denied', granted: false, canAskAgain: true });
    await render(<LocationActions />);
    await press(en.onboarding.useDeviceLocation);
    expect(screen.getByText(en.onboarding.locationDenied)).toBeTruthy();
    await chooseCairo();
    expect(screen.queryByText(en.onboarding.locationDenied)).toBeNull();
  });

  it('is shown until the system settings allow the location', async () => {
    ask.mockResolvedValue(BLOCKED);
    readPermission.mockResolvedValue(BLOCKED);
    await render(<LocationActions />);
    await press(en.onboarding.useDeviceLocation);
    await comeBack();
    expect(screen.getByText(en.onboarding.locationBlocked)).toBeTruthy();
    readPermission.mockResolvedValue(GRANTED);
    await comeBack();
    expect(screen.queryByText(en.onboarding.locationBlocked)).toBeNull();
    expect(screen.queryByRole('button', { name: en.onboarding.openSystemSettings })).toBeNull();
  });

  it('is announced when the place cannot be saved', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await render(<LocationActions />);
    db.runAsync = async () => {
      throw new Error('disk full');
    };
    await press(en.onboarding.useDeviceLocation);
    expect(screen.getByText(en.common.saveFailed)).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(spoken()).toEqual([]);
  });
});

describe('a screen reader hears', () => {
  it('which place was saved', async () => {
    await render(<LocationActions />);
    await press(en.onboarding.useDeviceLocation);
    expect(spoken()).toEqual(['Location saved. Mecca, Saudi Arabia']);
  });

  it.each([
    ['granted', en.notifications.turnedOn],
    ['askable', en.notifications.denied],
    ['blocked', en.notifications.blocked],
  ])('the result of asking for notifications: %s', async (answer, text) => {
    mockAskNotifications.mockResolvedValue(answer);
    await render(<NotificationsStep />);
    await press(en.notifications.turnOn);
    expect(spoken()).toEqual([text]);
  });
});
