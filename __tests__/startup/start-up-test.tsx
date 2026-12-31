import { render } from '@testing-library/react-native';
import { reloadAppAsync } from 'expo';
import { getLocales } from 'expo-localization';
import { router } from 'expo-router';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { I18nManager, Platform } from 'react-native';

import { StartupError } from '@/components/startup-error';
import { LATEST_VERSION } from '@/db/migrations';
import {
  loadAppSettings,
  saveAppSetting,
  saveCalculation,
  saveLocation,
} from '@/db/settings-repository';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';
import { useSettings } from '@/state/settings-store';
import type { AppSettings } from '@/state/settings-types';

import { openApp, pathname } from '../helpers/open-app';
import { splashMock } from '../helpers/quiet-platform';
import { newDatabase } from '../helpers/whole-app';

jest.mock('expo-sqlite', () => jest.requireActual('../helpers/whole-app').sqliteMock);
jest.mock('expo-notifications', () => jest.requireActual('../helpers/fake-notifications'));
jest.mock('@/features/azkar/content', () => {
  return jest.requireActual('../helpers/azkar-fixture').contentMock;
});
jest.mock('expo-localization', () => ({
  ...jest.requireActual('expo-localization'),
  getLocales: jest.fn(),
}));
jest.mock('expo', () => ({ ...jest.requireActual('expo'), reloadAppAsync: jest.fn() }));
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

const reload = jest.mocked(reloadAppAsync);
const hideSplash = splashMock.hide;
let forceRTL: jest.SpyInstance;
let allowRTL: jest.SpyInstance;

/** The phone's languages, and the direction the app started in. */
function phone(languages: string[], isRTL: boolean) {
  jest
    .mocked(getLocales)
    .mockReturnValue(
      languages.map((languageCode) => ({ languageCode, regionCode: 'US' })) as ReturnType<
        typeof getLocales
      >,
    );
  jest.replaceProperty(I18nManager, 'isRTL', isRTL);
}

beforeEach(() => {
  reload.mockReset();
  hideSplash.mockReset();
  forceRTL = jest.spyOn(I18nManager, 'forceRTL').mockImplementation(() => {});
  allowRTL = jest.spyOn(I18nManager, 'allowRTL').mockImplementation(() => {});
  phone(['en'], false);
});

afterEach(() => jest.restoreAllMocks());

describe('the first start', () => {
  it.each([
    ['English on an English phone', ['en'], false, en],
    ['Arabic on an Arabic phone', ['ar'], true, ar],
    ['the first language Werd has', ['fr', 'en', 'ar'], false, en],
    ['Arabic on a phone with neither', ['fr', 'tr'], true, ar],
  ])('greets in %s, without a reload', async (_, languages, isRTL, strings) => {
    phone(languages, isRTL);
    await newDatabase();
    await openApp();
    await waitFor(() => expect(screen.getByText(strings.onboarding.welcomeTitle)).toBeTruthy());
    expect(pathname()).toBe('/onboarding');
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('the splash', () => {
  it.each<[string, Partial<AppSettings>, string, string]>([
    ['the welcome page on the first start', {}, '/onboarding', en.onboarding.welcomeTitle],
    [
      'the location step after the language restart',
      { language: 'en', languageConfirmed: true },
      '/onboarding/location',
      en.onboarding.locationTitle,
    ],
    ['Home on a later start', { language: 'en', onboarded: true }, '/', en.tabs.home],
  ])('is hidden only once it can show %s', async (_, saved, path, text) => {
    let open = () => {};
    const opened = new Promise<void>((resolve) => (open = resolve));
    const db = await newDatabase();
    const read = db.getAllAsync;
    db.getAllAsync = async (...args) => {
      await opened;
      return read(...args) as never;
    };
    for (const [key, value] of Object.entries(saved)) {
      await saveAppSetting(db, key as keyof AppSettings, value);
    }
    const drawn: boolean[] = [];
    hideSplash.mockImplementation(() => drawn.push(screen.queryAllByText(text).length > 0));
    await openApp();
    expect(hideSplash).not.toHaveBeenCalled();
    await act(async () => open());
    await waitFor(() => expect(hideSplash).toHaveBeenCalled());
    expect(drawn).toEqual([true]);
    expect(pathname()).toBe(path);
  });
});

describe('a later start', () => {
  it('keeps Arabic for someone who went on in it before the choice was saved', async () => {
    phone(['en'], true);
    // The tab view says that the test renderer itself does not lay out right to left.
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await newDatabase();
    await saveAppSetting(db, 'languageConfirmed', true);
    await saveAppSetting(db, 'onboarded', true);
    await openApp();
    await waitFor(() => expect(hideSplash).toHaveBeenCalled());
    expect(useSettings.getState().language).toBe('ar');
  });

  it('reloads exactly once when the direction does not match, and shows nothing before', async () => {
    const db = await newDatabase();
    await saveAppSetting(db, 'language', 'ar');
    await saveAppSetting(db, 'onboarded', true);
    await openApp();
    await waitFor(() => expect(reload).toHaveBeenCalled());
    await act(async () => {});
    expect(reload).toHaveBeenCalledTimes(1);
    expect(allowRTL).toHaveBeenLastCalledWith(true);
    expect(forceRTL).toHaveBeenLastCalledWith(true);
    expect(hideSplash).not.toHaveBeenCalled();
    expect(screen.queryByText(ar.tabs.home)).toBeNull();
  });

  // Otherwise the direction would follow the phone's language if it changed later.
  it.each([
    ['ar', true],
    ['en', false],
  ] as const)('stores the direction of %s even when it matches', async (language, rtl) => {
    phone([language], rtl);
    const db = await newDatabase();
    await saveAppSetting(db, 'language', language);
    await openApp();
    await waitFor(() => expect(hideSplash).toHaveBeenCalled());
    expect(allowRTL).toHaveBeenLastCalledWith(rtl);
    expect(forceRTL).toHaveBeenLastCalledWith(rtl);
    expect(reload).not.toHaveBeenCalled();
  });

  it('opens with stored values this version does not know', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await newDatabase();
    await saveAppSetting(db, 'language', 'en');
    await saveAppSetting(db, 'theme', 'sepia' as never);
    await saveAppSetting(db, 'onboarded', true);
    await saveLocation(db, {
      latitude: 30.06,
      longitude: 31.25,
      cityId: null,
      countryCode: 'EG',
      displayName: 'Somewhere',
      displayNameAr: null,
      timeZone: 'Nowhere/Unknown',
      source: 'manual',
    });
    await saveCalculation(db, {
      methodId: 'Gone' as never,
      asrMethod: 'hanafi',
      highLatitudeRule: 'Gone' as never,
      adjustmentsMinutes: null as never,
    });
    await openApp();
    await waitFor(() => expect(screen.getAllByText(en.tabs.home).length).toBeGreaterThan(0));
    expect(screen.queryByText(en.startup.title)).toBeNull();
    expect(useSettings.getState().calculation?.methodId).toBe('Egyptian');
  });
});

it("asks on Home and Prayer about a saved method that is not the country's, until answered", async () => {
  // The pager cannot turn a page in the test renderer, and says so.
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const db = await newDatabase();
  await saveAppSetting(db, 'language', 'en');
  await saveAppSetting(db, 'onboarded', true);
  await saveLocation(db, {
    latitude: 24.7,
    longitude: 46.7,
    cityId: null,
    countryCode: 'SA',
    displayName: 'Somewhere',
    displayNameAr: null,
    timeZone: 'Asia/Riyadh',
    source: 'manual',
  });
  await saveCalculation(db, {
    methodId: 'NorthAmerica',
    asrMethod: 'standard',
    highLatitudeRule: 'recommended',
    adjustmentsMinutes: {},
  });
  await openApp();
  await waitFor(() => expect(screen.getByText(en.methodOffer.title)).toBeTruthy());
  expect(pathname()).toBe('/');
  await act(async () => router.navigate('/prayer'));
  await waitFor(() => expect(screen.getByLabelText(en.prayer.settings)).toBeTruthy());
  await fireEvent.press(screen.getByRole('button', { name: en.methodOffer.keep }));
  await waitFor(() => expect(screen.queryByText(en.methodOffer.title)).toBeNull());
  await act(async () => router.navigate('/'));
  await waitFor(() => expect(screen.queryByLabelText(en.prayer.settings)).toBeNull());
  expect(screen.getByText(en.home.greeting)).toBeTruthy();
  expect(screen.queryByText(en.methodOffer.title)).toBeNull();
  expect(useSettings.getState().calculation?.methodId).toBe('NorthAmerica');
  expect((await loadAppSettings(db)).keptMethods).toEqual(['SA:NorthAmerica']);
});

describe('a start that fails', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));

  const showsTheError = async (message: string) => {
    await openApp();
    await waitFor(() => expect(screen.getByText(en.startup.title)).toBeTruthy());
    expect(screen.getByText(new RegExp(message))).toBeTruthy();
    expect(hideSplash).toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  };

  it('says so when the database cannot be opened', async () => {
    const db = await newDatabase();
    await db.execAsync(`PRAGMA user_version = ${LATEST_VERSION + 1}`);
    await showsTheError('newer than this app');
  });

  it.each([
    ['ios', 'lastingIos', 'lasting'],
    ['android', 'lasting', 'lastingIos'],
  ] as const)('gives the advice that fits %s', async (os, shown, other) => {
    jest.replaceProperty(Platform, 'OS', os);
    await render(<StartupError error={new Error('Broken')} />);
    for (const strings of [ar, en]) {
      expect(screen.getByText(strings.startup[shown])).toBeTruthy();
      expect(screen.queryByText(strings.startup[other])).toBeNull();
    }
  });

  it('says so when the settings cannot be read', async () => {
    await newDatabase({
      getAllAsync: async () => {
        throw new Error('disk image is malformed');
      },
    });
    await showsTheError('disk image is malformed');
  });
});
