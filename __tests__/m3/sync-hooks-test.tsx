import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useAzkar } from '@/features/azkar/azkar-store';
import { registerTopUp } from '@/features/notifications/background-task';
import { DEFAULT_NOTIFICATIONS } from '@/features/notifications/domain/preferences';
import { syncNotifications } from '@/features/notifications/sync';
import { useNotificationSync } from '@/features/notifications/use-notification-sync';
import { syncAzkarWidgets, syncWidgets } from '@/features/widgets/sync';
import { useAzkarWidgetSync, useWidgetSync } from '@/features/widgets/use-widget-sync';
import { useSettings } from '@/state/settings-store';
import { DEFAULT_SETTINGS, type UserLocation } from '@/state/settings-types';

jest.mock('@/features/azkar/content', () => {
  return jest.requireActual('../helpers/azkar-fixture').contentMock;
});
jest.mock('@/features/notifications/background-task', () => ({
  registerTopUp: jest.fn(async () => undefined),
}));
jest.mock('@/features/notifications/sync', () => ({
  syncNotifications: jest.fn(async () => undefined),
}));
jest.mock('@/features/widgets/sync', () => ({
  syncWidgets: jest.fn(async () => undefined),
  syncAzkarWidgets: jest.fn(async () => undefined),
}));

const RIYADH: UserLocation = {
  latitude: 24.7,
  longitude: 46.7,
  timeZone: 'Asia/Riyadh',
  cityId: null,
  countryCode: 'SA',
  displayName: 'Somewhere',
  displayNameAr: null,
  source: 'manual',
};

const alerts = jest.mocked(syncNotifications);
const widgets = jest.mocked(syncWidgets);
const azkarWidgets = jest.mocked(syncAzkarWidgets);

let listeners: Set<(state: AppStateStatus) => void>;
const appIs = (state: AppStateStatus) => act(async () => listeners.forEach((l) => l(state)));
const change = (state: Partial<ReturnType<typeof useSettings.getState>>) =>
  act(async () => useSettings.setState(state));

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-03-10T10:00:00Z') });
  jest.clearAllMocks();
  listeners = new Set();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    listeners.add(listener as (state: AppStateStatus) => void);
    return { remove: () => void listeners.delete(listener as never) } as never;
  });
  useSettings.setState({
    ...DEFAULT_SETTINGS,
    location: RIYADH,
    calculation: null,
    onboarded: true,
  });
  useAzkar.setState({ loaded: true, progress: {}, myWerd: [], favorites: [] });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useNotificationSync', () => {
  it('waits for onboarding, then syncs and registers the background top-up', async () => {
    useSettings.setState({ onboarded: false });
    await renderHook(() => useNotificationSync());
    await appIs('active');
    expect(alerts).not.toHaveBeenCalled();
    expect(registerTopUp).not.toHaveBeenCalled();
    await change({ onboarded: true });
    expect(alerts).toHaveBeenCalledTimes(1);
    expect(registerTopUp).toHaveBeenCalledTimes(1);
  });

  it('syncs on each return to the app, not when it is left', async () => {
    await renderHook(() => useNotificationSync());
    await appIs('background');
    expect(alerts).toHaveBeenCalledTimes(1);
    await appIs('active');
    expect(alerts).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['location', { location: { ...RIYADH, latitude: 21.4 } }],
    ['language', { language: 'en' }],
    ['color', { color: 'maroon' }],
    ['preferences', { notifications: { ...DEFAULT_NOTIFICATIONS, enabled: true } }],
    [
      'calculation',
      {
        calculation: {
          methodId: 'Karachi',
          asrMethod: 'hanafi',
          highLatitudeRule: 'recommended',
          adjustmentsMinutes: {},
        },
      },
    ],
  ] as const)('syncs with a new %s, once', async (key, state) => {
    useSettings.setState({ language: 'ar' });
    await renderHook(() => useNotificationSync());
    const listening = listeners.size;
    await change(state as never);
    expect(alerts).toHaveBeenCalledTimes(2);
    expect(alerts.mock.lastCall![0][key]).toEqual(Object.values(state)[0]);
    expect(listeners.size).toBe(listening);
    // Nothing to do with the alerts.
    await change({ theme: 'dark' });
    expect(alerts).toHaveBeenCalledTimes(2);
  });
});

describe('useWidgetSync', () => {
  it('waits for onboarding', async () => {
    useSettings.setState({ onboarded: false });
    await renderHook(() => useWidgetSync());
    await appIs('active');
    await act(async () => jest.advanceTimersByTime(5000));
    expect(widgets).not.toHaveBeenCalled();
  });

  it.each([
    { location: { ...RIYADH, latitude: 21.4 } },
    { language: 'en' },
    { theme: 'dark' },
    { hijriAdjustment: 1 },
    { widgetDate: 'none' },
    { widgetSunrise: false },
    { color: 'maroon' },
    { widgetTransparency: 40 },
  ] as const)('hands the prayer widgets a changed setting: %j', async (state) => {
    useSettings.setState({ language: 'ar' });
    await renderHook(() => useWidgetSync());
    expect(widgets).toHaveBeenCalledTimes(1);
    await change(state as never);
    expect(widgets).toHaveBeenCalledTimes(2);
    expect(widgets).toHaveBeenLastCalledWith(expect.objectContaining(state));
    await appIs('active');
    expect(widgets).toHaveBeenCalledTimes(3);
  });
});

describe('useAzkarWidgetSync', () => {
  const MORNING = 'morning-evening|2026-03-10|morning';
  const progressOf = () => azkarWidgets.mock.lastCall![0].progress['morning-evening'];
  const count = (n: number, round = MORNING) =>
    act(async () => useAzkar.setState({ progress: { [round]: { 'dorar-1': n, 'dorar-2': 1 } } }));
  const open = () => renderHook(() => useAzkarWidgetSync(new Date()));

  it('waits for onboarding, and until the counts are read', async () => {
    useSettings.setState({ onboarded: false });
    await open();
    await act(async () => jest.advanceTimersByTime(5000));
    await change({ onboarded: true });
    await act(async () => useAzkar.setState({ loaded: false }));
    await act(async () => jest.advanceTimersByTime(5000));
    expect(azkarWidgets).not.toHaveBeenCalled();
    await act(async () => useAzkar.setState({ loaded: true }));
    await act(async () => jest.advanceTimersByTime(1000));
    expect(azkarWidgets).toHaveBeenCalledTimes(1);
  });

  it('hands the azkar widgets the counts once they pause, or as the app is left', async () => {
    await open();
    expect(azkarWidgets).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(1000));
    expect(azkarWidgets).toHaveBeenCalledTimes(1);
    expect(progressOf().rounds).toEqual([]);
    await count(3);
    expect(azkarWidgets).toHaveBeenCalledTimes(1);
    await appIs('background');
    expect(azkarWidgets).toHaveBeenCalledTimes(2);
    expect(progressOf().rounds).toHaveLength(1);
    expect(progressOf().rounds[0]!.done).toBeGreaterThan(0);
    await act(async () => jest.advanceTimersByTime(5000));
    expect(azkarWidgets).toHaveBeenCalledTimes(2);
  });

  it("does not show yesterday's counts as today's", async () => {
    await count(3, 'morning-evening|2026-03-09|morning');
    await open();
    await act(async () => jest.advanceTimersByTime(1000));
    expect(progressOf().rounds).toEqual([]);
  });
});
