import { act, render, screen } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import NotificationSettings from '@/app/notification-settings';
import { syncNotifications } from '@/features/notifications/sync';
import { useNotificationSync } from '@/features/notifications/use-notification-sync';
import { DayRing } from '@/features/prayer/components/day-ring';
import { PrayerThread } from '@/features/prayer/components/prayer-thread';
import { defaultCalculation } from '@/features/prayer/domain/default-calculation';
import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';
import { prayerDay } from '@/features/prayer/domain/schedule';
import { syncWidgets } from '@/features/widgets/sync';
import { useWidgetSync } from '@/features/widgets/use-widget-sync';
import { readyI18n } from '@/i18n';
import { ar } from '@/i18n/ar';
import { useSettings } from '@/state/settings-store';
import { DEFAULT_SETTINGS, type UserLocation } from '@/state/settings-types';

// Loading the screens takes long on a busy machine.
jest.setTimeout(60_000);

let mockHour24 = false;
jest.mock('expo-localization', () => {
  const calendars = () => [{ timeZone: 'Asia/Riyadh', uses24hourClock: mockHour24 }];
  return {
    ...jest.requireActual<object>('expo-localization'),
    getCalendars: calendars,
    useCalendars: calendars,
  };
});
jest.mock('@/features/notifications/sync', () => ({
  syncNotifications: jest.fn(async () => ({})),
  onSynced: () => () => {},
}));
jest.mock('expo-notifications', () => ({ getAllScheduledNotificationsAsync: async () => [] }));
jest.mock('@/features/notifications/background-task', () => ({ registerTopUp: async () => {} }));
jest.mock('@/features/notifications/platform', () => ({
  ...jest.requireActual('../helpers/quiet-platform').platformMock,
  missingSounds: async () => new Set(),
  CAN_CHOOSE_SOUND: false,
  HAS_TIMING_CONTROLS: true,
}));
jest.mock('@/features/widgets/sync', () => ({
  syncWidgets: jest.fn(async () => {}),
  syncAzkarWidgets: jest.fn(async () => {}),
}));
jest.mock('@/features/azkar/content', () => {
  return jest.requireActual('../helpers/azkar-fixture').contentMock;
});
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: () => {},
  useIsFocused: () => true,
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual<typeof import('react-native')>('react-native').View,
}));

const RIYADH: UserLocation = {
  latitude: 24.69,
  longitude: 46.72,
  cityId: null,
  countryCode: 'SA',
  displayName: 'Riyadh',
  displayNameAr: null,
  timeZone: 'Asia/Riyadh',
  source: 'manual',
};
const calculation = defaultCalculation('SA');
/** 17:00 in Riyadh, with Maghrib next at 17:59. */
const NOW = new Date('2026-03-08T14:00:00Z');
const DAY = prayerDay(adhanProvider, RIYADH, calculation, NOW);

const listeners = new Set<(state: AppStateStatus) => void>();
/** The user changes the clock in the phone's settings, and comes back. */
const changeClock = (hour24: boolean) =>
  act(async () => {
    listeners.forEach((listener) => listener('background'));
    mockHour24 = hour24;
    listeners.forEach((listener) => listener('active'));
  });

beforeEach(async () => {
  mockHour24 = false;
  listeners.clear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    listeners.add(listener as (state: AppStateStatus) => void);
    return {
      remove: () => listeners.delete(listener as (state: AppStateStatus) => void),
    } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
  jest.mocked(syncNotifications).mockClear();
  jest.mocked(syncWidgets).mockClear();
  useSettings.setState({
    ...DEFAULT_SETTINGS,
    language: 'en',
    onboarded: true,
    location: RIYADH,
    calculation,
  });
  await readyI18n('en');
});

afterEach(() => jest.restoreAllMocks());

function Syncs() {
  useNotificationSync();
  useWidgetSync();
  return null;
}

it('reaches the alerts and the widgets on the next return, with nothing else changed', async () => {
  await render(<Syncs />);
  const last = () => [
    jest.mocked(syncNotifications).mock.lastCall?.[0].hour24,
    jest.mocked(syncWidgets).mock.lastCall?.[0].hour24,
  ];
  expect(last()).toEqual([false, false]);
  await changeClock(true);
  expect(last()).toEqual([true, true]);
  await changeClock(false);
  expect(last()).toEqual([false, false]);
});

it('reaches the ring, for the eye and the ear', async () => {
  await render(<DayRing day={DAY} now={NOW} timeZone="Asia/Riyadh" />);
  const label = (text: RegExp) => screen.queryAllByLabelText(text);
  expect(screen.getByText('5:59 PM', { includeHiddenElements: true })).toBeTruthy();
  expect(label(/Next prayer Maghrib at 5:59 PM.*Now 5:00 PM/)).toHaveLength(1);
  await changeClock(true);
  expect(screen.getByText('17:59', { includeHiddenElements: true })).toBeTruthy();
  expect(label(/Next prayer Maghrib at 17:59.*Now 17:00/)).toHaveLength(1);
  expect(label(/Maghrib 17:59/)).toHaveLength(1);
  expect(JSON.stringify(screen.toJSON())).not.toMatch(/\d [AP]M/);
});

it('reaches the list of the day', async () => {
  const { schedule, next, previous } = DAY;
  await render(
    <PrayerThread
      times={schedule.times}
      next={next}
      previous={previous}
      now={NOW}
      timeZone="Asia/Riyadh"
      onAlertPress={() => {}}
    />,
  );
  expect(JSON.stringify(screen.toJSON())).toMatch(/5:59.PM/);
  await changeClock(true);
  expect(screen.getByText('17:59')).toBeTruthy();
  expect(screen.getByText('Now 17:00')).toBeTruthy();
  expect(JSON.stringify(screen.toJSON())).not.toMatch(/\d.[AP]M/);
});

it('reads the times of the ring once, in the order of the day', async () => {
  await render(<DayRing day={DAY} now={NOW} timeZone="Asia/Riyadh" />);
  const whole = screen.getByLabelText(/^Fajr .*, Sunrise .*, Dhuhr .*, Asr .*, Maghrib .*, Isha /);
  expect(whole.props.accessible).toBe(true);
  // The names around the ring are for the eye only.
  for (const name of ['Fajr', 'Isha']) expect(screen.queryByText(name)).toBeNull();
  expect(screen.getByText('Fajr', { includeHiddenElements: true })).toBeTruthy();
});

describe('the notification settings', () => {
  const alerts = structuredClone(DEFAULT_SETTINGS.notifications);
  alerts.enabled = true;
  alerts.prayers.fajr = { ...alerts.prayers.fajr, enabled: true, offsetMinutes: -10 };
  alerts.prayers.isha = { ...alerts.prayers.isha, enabled: true, offsetMinutes: 5 };
  const reminder = (change: object) => ({ ...alerts.reminders.morning, enabled: true, ...change });

  it('write a reminder on the 24-hour clock', async () => {
    const morning = reminder({ mode: 'clock', clockMinutes: 15 });
    useSettings.setState({
      notifications: { ...alerts, reminders: { ...alerts.reminders, morning } },
    });
    await render(<NotificationSettings />);
    expect(screen.getByText(/^12:15.AM$/)).toBeTruthy();
    await changeClock(true);
    expect(screen.getByText('00:15')).toBeTruthy();
  });

  it('put before and after first in Arabic, and say after once in a reminder', async () => {
    const morning = reminder({ mode: 'prayer', offsetMinutes: 30 });
    useSettings.setState({
      language: 'ar',
      notifications: { ...alerts, reminders: { ...alerts.reminders, morning } },
    });
    await readyI18n('ar');
    await render(<NotificationSettings />);
    expect(screen.getByText('قبل 10 د')).toBeTruthy();
    expect(screen.getByText('بعد 5 د')).toBeTruthy();
    expect(
      screen.getByText(ar.notifications.minutesAfterPrayer.replace('{{prayer}}', ar.prayers.fajr)),
    ).toBeTruthy();
    expect(screen.getByText('30 د')).toBeTruthy();
  });
});
