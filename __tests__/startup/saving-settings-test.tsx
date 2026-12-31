import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Alert } from 'react-native';

import AzkarReader from '@/app/azkar/[list]';
import SettingsScreen from '@/app/(tabs)/settings';
import NotificationSettings from '@/app/notification-settings';
import PrayerSettings from '@/app/prayer-settings';
import WidgetSettings from '@/app/widget-settings';
import { SPEAK_PAUSE } from '@/components/stepper';
import { migrate } from '@/db/migrations';
import { loadAppSettings, loadCalculation } from '@/db/settings-repository';
import type { Database } from '@/db/types';
import { useAzkar } from '@/features/azkar/azkar-store';
import { MethodOfferCard } from '@/features/prayer/components/method-offer-card';
import { MAX_ADJUSTMENT_MINUTES } from '@/features/prayer/domain/prayer-calculation';
import { readyI18n } from '@/i18n';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';
import { attachDatabase, useSettings } from '@/state/settings-store';
import { DEFAULT_SETTINGS, type CalculationSettings } from '@/state/settings-types';

import { memoryDatabase } from '../helpers/node-sqlite';
import { platformMock } from '../helpers/quiet-platform';

// Jest's own stand-in is a phone on the 24-hour clock.
jest.mock('expo-localization', () => {
  const calendars = () => [{ timeZone: 'Africa/Cairo', uses24hourClock: false }];
  return {
    ...jest.requireActual<object>('expo-localization'),
    getCalendars: calendars,
    useCalendars: calendars,
  };
});
jest.mock('@/features/azkar/content', () => {
  return jest.requireActual('../helpers/azkar-fixture').contentMock;
});
jest.mock('expo-notifications', () => ({
  ...jest.requireActual('../helpers/fake-notifications'),
  getAllScheduledNotificationsAsync: async () => [],
}));
jest.mock('@/features/notifications/platform', () => ({
  ...jest.requireActual('../helpers/quiet-platform').platformMock,
  missingSounds: async () => new Set(),
}));
jest.mock('@/features/notifications/sync', () => {
  return jest.requireActual('../helpers/quiet-platform').syncMock;
});
jest.mock('expo-router', () => ({
  router: { push: () => {} },
  useRouter: () => ({ push: () => {} }),
  Stack: { Screen: () => null },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({ list: 'sleep' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const northAmerica: CalculationSettings = {
  methodId: 'NorthAmerica',
  asrMethod: 'hanafi',
  highLatitudeRule: 'recommended',
  adjustmentsMinutes: {},
};

const inCairo = {
  latitude: 30.06,
  longitude: 31.25,
  cityId: null,
  countryCode: 'EG',
  displayName: 'Cairo, Egypt',
  displayNameAr: null,
  timeZone: 'Africa/Cairo',
  source: 'manual' as const,
};

// Loading the screens takes long on a busy machine.
jest.setTimeout(60_000);

let db: Database;
const press = (name: string | RegExp, role: 'button' | 'radio' | 'switch' = 'button') =>
  fireEvent.press(screen.getByRole(role, { name }));
const failSaves = () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  db.runAsync = async () => {
    throw new Error('disk full');
  };
};

beforeEach(async () => {
  await readyI18n('en');
  db = memoryDatabase();
  await migrate(db);
  attachDatabase(db);
  useSettings.setState({
    ...DEFAULT_SETTINGS,
    language: 'en',
    location: inCairo,
    calculation: northAmerica,
  });
});

afterEach(() => jest.restoreAllMocks());

it('saves that the end of a count is not to be felt', async () => {
  await render(<SettingsScreen />);
  await press(new RegExp(en.azkar.vibration), 'switch');
  expect(useSettings.getState().azkarVibration).toBe(false);
  expect((await loadAppSettings(db)).azkarVibration).toBe(false);
});

describe('the prayer settings', () => {
  const increaseFajr = en.prayerSettings.increase.replace('{{name}}', en.prayers.fajr);

  it('count every tap on a stepper, and stop at the limit', async () => {
    await render(<PrayerSettings />);
    for (let tap = 0; tap < 5; tap++) await press(increaseFajr);
    expect((await loadCalculation(db))?.adjustmentsMinutes).toEqual({ fajr: 5 });
    const nearLimit = { fajr: MAX_ADJUSTMENT_MINUTES - 1 };
    await act(async () =>
      useSettings.setState({ calculation: { ...northAmerica, adjustmentsMinutes: nearLimit } }),
    );
    for (let tap = 0; tap < 3; tap++) await press(increaseFajr);
    expect((await loadCalculation(db))?.adjustmentsMinutes).toEqual({
      fajr: MAX_ADJUSTMENT_MINUTES,
    });
  });

  it('say so when a change cannot be saved, and keep the old value', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await render(<PrayerSettings />);
    failSaves();
    await press(increaseFajr);
    expect(alert).toHaveBeenCalledTimes(1);
    expect(useSettings.getState().calculation).toEqual(northAmerica);
  });
});

describe('taps faster than the phone saves', () => {
  /** Holds every save back until it is let through: all of them, or as many as given. */
  const holdSaves = () => {
    const real = db.runAsync.bind(db);
    const held: (() => void)[] = [];
    db.runAsync = async (...args) => {
      await new Promise<void>((resolve) => held.push(resolve));
      return real(...args);
    };
    return async (count = Infinity) => {
      for (let i = 0; i < count && held.length > 0; i++) await act(async () => held.shift()!());
    };
  };
  const named = (text: string, name: string) => text.replace('{{name}}', name);
  const increase = (name: string) => named(en.prayerSettings.increase, name);
  const decrease = (name: string) => named(en.prayerSettings.decrease, name);
  const tap = async (name: string, times: number) => {
    for (let i = 0; i < times; i++) await press(name);
  };

  it('all count for the minutes of a prayer, and keep those of another', async () => {
    const release = holdSaves();
    await render(<PrayerSettings />);
    await tap(increase(en.prayers.fajr), 5);
    await tap(decrease(en.prayers.asr), 3);
    await press(en.methods.Karachi, 'radio');
    expect(screen.getByText('+5 min')).toBeTruthy();
    expect(screen.getByText('-3 min')).toBeTruthy();
    await release();
    const saved = {
      ...northAmerica,
      methodId: 'Karachi',
      adjustmentsMinutes: { fajr: 5, asr: -3 },
    };
    expect(await loadCalculation(db)).toEqual(saved);
    expect(useSettings.getState().calculation).toEqual(saved);
    expect(screen.getByText('+5 min')).toBeTruthy();
  });

  it('all count for the Hijri date, which stops at its limit', async () => {
    const release = holdSaves();
    await render(<PrayerSettings />);
    await tap(increase(en.prayerSettings.hijri), 4);
    expect(screen.getByText('+2 d')).toBeTruthy();
    await release();
    expect((await loadAppSettings(db)).hijriAdjustment).toBe(2);
  });

  it('all count for the transparency of the widgets', async () => {
    const release = holdSaves();
    await render(<WidgetSettings />);
    await tap(increase(en.widgets.transparency), 5);
    expect(screen.getByText('25%')).toBeTruthy();
    await release();
    expect((await loadAppSettings(db)).widgetTransparency).toBe(25);
  });

  it('all count for an alert and a reminder', async () => {
    const { notifications } = DEFAULT_SETTINGS;
    const { reminders } = notifications;
    useSettings.setState({
      notifications: {
        ...notifications,
        enabled: true,
        reminders: { ...reminders, sleep: { ...reminders.sleep, enabled: true } },
      },
    });
    const release = holdSaves();
    await render(<NotificationSettings />);
    await tap(decrease(en.prayers.fajr), 5);
    await tap(increase(en.notifications.reminders.sleep), 3);
    expect(screen.getByText('25 min before')).toBeTruthy();
    expect(screen.getByLabelText(`${en.prayers.fajr}: 25 minutes before`)).toBeTruthy();
    expect(screen.getByText(/^10:45/)).toBeTruthy();
    await release();
    const saved = (await loadAppSettings(db)).notifications;
    expect(saved.prayers.fajr).toMatchObject({ enabled: true, offsetMinutes: -25 });
    expect(saved.reminders.sleep.clockMinutes).toBe(22 * 60 + 45);
  });

  describe('beside other changes to the notifications', () => {
    const { notifications } = DEFAULT_SETTINGS;
    const sleep = { ...notifications.reminders.sleep, enabled: true, mode: 'prayer' as const };
    const name = en.notifications.reminders.sleep;
    const stored = async () => (await loadAppSettings(db)).notifications;

    beforeEach(() => {
      jest.mocked(platformMock.notificationPermission).mockResolvedValue('granted');
      useSettings.setState({
        notifications: {
          ...notifications,
          enabled: true,
          reminders: { ...notifications.reminders, sleep },
        },
      });
    });
    afterEach(() => {
      jest.mocked(platformMock.notificationPermission).mockResolvedValue('askable');
    });

    it('go to the setting they were made on when a reminder changes to a clock time', async () => {
      const release = holdSaves();
      await render(<NotificationSettings />);
      await tap(increase(name), 2);
      await press(en.notifications.atClock, 'radio');
      await release(2);
      expect(useSettings.getState().notifications.reminders.sleep.mode).toBe('clock');
      expect(screen.getByText(/^10:00/)).toBeTruthy();
      await tap(increase(name), 1);
      expect(screen.getByText(/^10:15/)).toBeTruthy();
      await release();
      expect((await stored()).reminders.sleep).toMatchObject({
        offsetMinutes: sleep.offsetMinutes + 10,
        clockMinutes: 22 * 60 + 15,
      });
    });

    it('do not have the clock time read out after a change of the offset', async () => {
      jest.useFakeTimers();
      try {
        const announce = jest
          .spyOn(AccessibilityInfo, 'announceForAccessibility')
          .mockReturnValue(undefined);
        announce.mockClear();
        await render(<NotificationSettings />);
        await tap(increase(name), 1);
        await press(en.notifications.atClock, 'radio');
        await act(async () => jest.advanceTimersByTime(SPEAK_PAUSE * 2));
        expect(announce).not.toHaveBeenCalled();
      } finally {
        jest.useRealTimers();
      }
    });

    it('do not turn alerts off that were turned on meanwhile', async () => {
      const release = holdSaves();
      await render(<NotificationSettings />);
      await tap(increase(en.prayers.fajr), 3);
      await press(en.notifications.master, 'switch');
      await release(2);
      expect(useSettings.getState().notifications.enabled).toBe(false);
      // The last taps are being saved now, with alerts off.
      await press(en.notifications.master, 'switch');
      await release();
      expect(await stored()).toMatchObject({
        enabled: true,
        prayers: { fajr: { offsetMinutes: 15 } },
      });
    });
  });

  it('are kept when the method is changed from the question about it', async () => {
    const release = holdSaves();
    await render(<PrayerSettings />);
    await tap(increase(en.prayers.fajr), 3);
    await tap(decrease(en.prayers.asr), 1);
    await screen.unmount();
    await render(<MethodOfferCard />);
    await press(en.methodOffer.change);
    await release();
    expect(await loadCalculation(db)).toEqual({
      ...northAmerica,
      methodId: 'Egyptian',
      adjustmentsMinutes: { fajr: 3, asr: -1 },
    });
  });

  it('all count for the text size of the reader, and a failure is said', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const release = holdSaves();
    useAzkar.setState({ loaded: true });
    await render(<AzkarReader />);
    await tap(en.azkar.larger, 2);
    await release();
    expect((await loadAppSettings(db)).azkarTextSize).toBe(DEFAULT_SETTINGS.azkarTextSize + 2);
    expect(alert).not.toHaveBeenCalled();

    failSaves();
    await press(en.azkar.smaller);
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert.mock.lastCall?.[1]).toBe(en.common.saveFailed);
  });

  it('go back to the saved number with one message when saving fails', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await render(<PrayerSettings />);
    await tap(increase(en.prayers.fajr), 1);
    failSaves();
    await tap(increase(en.prayers.fajr), 1);
    expect(screen.getByText('+1 min')).toBeTruthy();
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert.mock.lastCall?.[1]).toBe(en.common.saveFailed);
  });

  it('are read out in full words, in Arabic too', async () => {
    jest.useFakeTimers();
    try {
      await readyI18n('ar');
      useSettings.setState({ language: 'ar' });
      const announce = jest
        .spyOn(AccessibilityInfo, 'announceForAccessibility')
        .mockReturnValue(undefined);
      announce.mockClear();
      await render(<PrayerSettings />);
      const later = ar.prayerSettings.increase.replace('{{name}}', ar.prayers.fajr);
      const earlier = ar.prayerSettings.decrease.replace('{{name}}', ar.prayers.fajr);
      const spokenAfter = async (name: string, times: number) => {
        await tap(name, times);
        await act(async () => jest.advanceTimersByTime(SPEAK_PAUSE));
        return announce.mock.lastCall?.[0];
      };
      expect(await spokenAfter(later, 2)).toBe('زيادة دقيقتين');
      expect(await spokenAfter(earlier, 2)).toBe(ar.prayerSettings.unchanged);
      expect(await spokenAfter(earlier, 5)).toBe('إنقاص 5 دقائق');
      expect(announce).toHaveBeenCalledTimes(3);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('the question about the method', () => {
  it('changes only the method when the user agrees', async () => {
    await render(<MethodOfferCard />);
    expect(screen.getByText(new RegExp(en.methods.Egyptian))).toBeTruthy();
    expect(useSettings.getState().calculation).toEqual(northAmerica);
    await press(en.methodOffer.change);
    expect(await loadCalculation(db)).toEqual({ ...northAmerica, methodId: 'Egyptian' });
    expect(screen.toJSON()).toBeNull();
  });

  it('remembers that the user keeps the method, and asks again only in another country', async () => {
    await render(<MethodOfferCard />);
    await press(en.methodOffer.keep);
    expect(screen.toJSON()).toBeNull();
    expect(useSettings.getState().calculation).toEqual(northAmerica);
    expect((await loadAppSettings(db)).keptMethods).toEqual(['EG:NorthAmerica']);
    await act(async () =>
      useSettings.setState({
        location: { ...inCairo, countryCode: 'SA', timeZone: 'Asia/Riyadh' },
      }),
    );
    expect(screen.getByText(new RegExp(en.methods.UmmAlQura))).toBeTruthy();
  });

  // The test phone's region is the United States, whose method is North America.
  it('does not claim a suggestion for a country without a method of its own', async () => {
    useSettings.setState({
      location: { ...inCairo, countryCode: 'GB', displayName: 'London, United Kingdom' },
    });
    await render(<MethodOfferCard />);
    expect(screen.getByText(/no method specific to that country/)).toBeTruthy();
    expect(screen.queryByText(/suggested for London/)).toBeNull();
    await press(
      en.methodOffer.changeGeneral.replace('{{suggested}}', en.methods.MuslimWorldLeague),
    );
    expect((await loadCalculation(db))?.methodId).toBe('MuslimWorldLeague');
    expect(screen.toJSON()).toBeNull();
  });

  it('is not asked about a method chosen in a country without its own', async () => {
    useSettings.setState({
      location: { ...inCairo, countryCode: 'BD' },
      calculation: { ...northAmerica, methodId: 'Karachi' },
    });
    await render(<MethodOfferCard />);
    expect(screen.toJSON()).toBeNull();
  });

  it('mentions minutes adjusted by hand', async () => {
    await render(<MethodOfferCard />);
    expect(screen.queryByText(en.methodOffer.adjusted)).toBeNull();
    await act(async () =>
      useSettings.setState({ calculation: { ...northAmerica, adjustmentsMinutes: { fajr: -20 } } }),
    );
    expect(screen.getByText(en.methodOffer.adjusted)).toBeTruthy();
  });

  it('is not asked after the method is picked by hand in the settings', async () => {
    await render(<PrayerSettings />);
    await press(en.methods.Karachi, 'radio');
    await screen.unmount();
    await render(<MethodOfferCard />);
    expect(screen.toJSON()).toBeNull();
  });

  it('stays when the answer cannot be saved', async () => {
    await render(<MethodOfferCard />);
    failSaves();
    await press(en.methodOffer.keep);
    expect(screen.getByText(en.common.saveFailed)).toBeTruthy();
    expect(screen.getByText(en.methodOffer.title)).toBeTruthy();
  });
});
