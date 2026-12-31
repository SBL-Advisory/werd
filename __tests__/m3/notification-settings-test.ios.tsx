import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, AppState, Linking, Platform, type AppStateStatus } from 'react-native';

import SettingsScreen from '@/app/(tabs)/settings';
import NotificationSettings from '@/app/notification-settings';
import { migrate } from '@/db/migrations';
import { DEFAULT_NOTIFICATIONS } from '@/features/notifications/domain/preferences';
import { useNotificationSync } from '@/features/notifications/use-notification-sync';
import { readyI18n } from '@/i18n';
import { en } from '@/i18n/en';
import { attachDatabase, useSettings } from '@/state/settings-store';
import { DEFAULT_SETTINGS } from '@/state/settings-types';

import { calls, newPhone, phone } from '../helpers/fake-phone';
import { memoryDatabase } from '../helpers/node-sqlite';

jest.mock(
  'expo-notifications',
  () => jest.requireActual('../helpers/fake-phone').notificationsMock,
);
jest.mock('../../modules/werd-sounds', () => ({ WerdSounds: null }));
jest.mock('@/features/notifications/background-task', () => ({ registerTopUp: async () => {} }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: () => {} }),
  useIsFocused: () => true,
}));

jest.setTimeout(60_000);

const n = en.notifications;
const db = memoryDatabase();
let listeners: Set<(state: AppStateStatus) => void>;

beforeAll(async () => {
  await migrate(db);
  attachDatabase(db);
  await readyI18n('en');
});

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-03-10T10:00:00Z') });
  newPhone();
  listeners = new Set();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    listeners.add(listener as (state: AppStateStatus) => void);
    return { remove: () => void listeners.delete(listener as never) } as never;
  });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  useSettings.setState({
    ...DEFAULT_SETTINGS,
    language: 'en',
    onboarded: true,
    location: {
      latitude: 24.7,
      longitude: 46.7,
      timeZone: 'Asia/Riyadh',
      cityId: null,
      countryCode: 'SA',
      displayName: 'Somewhere',
      displayNameAr: null,
      source: 'manual',
    },
    calculation: null,
    notifications: { ...DEFAULT_NOTIFICATIONS, enabled: true },
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const flush = () => act(async () => void (await jest.advanceTimersByTimeAsync(1000)));
const comeBack = async () => {
  await act(async () => listeners.forEach((l) => l('active')));
  await flush();
};
const enabled = () => useSettings.getState().notifications.enabled;

function Screens() {
  useNotificationSync();
  return (
    <>
      <SettingsScreen />
      <NotificationSettings />
    </>
  );
}
const open = async () => {
  await render(<Screens />);
  await flush();
};

describe('the notification settings on iPhone', () => {
  it('say that alerts are on, without asking for what only Android has', async () => {
    expect(Platform.OS).toBe('ios');
    // Numbers that would limit a category on Android.
    phone.channels.set('prayers', 0);
    phone.exact = false;
    await open();
    expect(screen.getByText(n.turnedOn)).toBeTruthy();
    expect(screen.getByText(n.permissionOn)).toBeTruthy();
    expect(screen.getByText(n.reliabilityBodyIos)).toBeTruthy();
    for (const text of [n.exactOff, n.battery, n.unused, n.prayerSound, n.someLimited]) {
      expect(screen.queryByText(text)).toBeNull();
    }
    expect(calls.channels).not.toHaveBeenCalled();
    expect(calls.exact).not.toHaveBeenCalled();
    expect(phone.scheduled.size).toBeGreaterThan(0);
  });

  it('follow what is changed in the system settings, on both screens', async () => {
    await open();
    phone.permission = { granted: false, canAskAgain: false };
    await comeBack();
    expect(screen.queryByText(n.turnedOn)).toBeNull();
    // The settings tab, the switch and the section on delivery.
    expect(screen.getAllByText(n.permissionOff)).toHaveLength(3);
    phone.permission = { granted: true, canAskAgain: true };
    await comeBack();
    expect(screen.queryByText(n.permissionOff)).toBeNull();
    expect(screen.getByText(n.turnedOn)).toBeTruthy();
  });

  it('finish turning on after it was asked for here and allowed there', async () => {
    useSettings.setState({ notifications: DEFAULT_NOTIFICATIONS });
    phone.permission = phone.answer = { granted: false, canAskAgain: false };
    await open();
    await fireEvent.press(screen.getByRole('switch', { name: n.master }));
    await flush();
    expect(enabled()).toBe(false);
    phone.permission = { granted: true, canAskAgain: true };
    await comeBack();
    expect(enabled()).toBe(true);
  });

  it('send a test, and say beside the button when that fails', async () => {
    jest.mocked(AccessibilityInfo.announceForAccessibility).mockClear();
    const announce = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => {});
    jest.spyOn(Linking, 'openSettings').mockRejectedValue(new Error('no'));
    await open();
    await fireEvent.press(screen.getByRole('button', { name: n.test }));
    await flush();
    expect(phone.shown.map((s) => s.identifier)).toEqual(['test']);
    expect(announce).not.toHaveBeenCalled();

    phone.permission = { granted: false, canAskAgain: false };
    await comeBack();
    await fireEvent.press(screen.getByRole('button', { name: en.onboarding.openSystemSettings }));
    await flush();
    expect(screen.getAllByText(n.actionFailed)).toHaveLength(1);
    expect(announce.mock.calls).toEqual([[n.actionFailed]]);
  });
});
