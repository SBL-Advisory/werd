import { router, type Href } from 'expo-router';
import { act, screen, waitFor } from 'expo-router/testing-library';

import { saveAppSetting } from '@/db/settings-repository';
import { en } from '@/i18n/en';
import type { AppSettings } from '@/state/settings-types';

import { openApp, pathname } from '../helpers/open-app';
import { newDatabase } from '../helpers/whole-app';

jest.mock('expo-sqlite', () => jest.requireActual('../helpers/whole-app').sqliteMock);
jest.mock('expo-notifications', () => jest.requireActual('../helpers/fake-notifications'));
jest.mock('@/features/azkar/content', () => {
  return jest.requireActual('../helpers/azkar-fixture').contentMock;
});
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

/** The titles the native headers get, which the back button of the next screen shows. */
const titles = () =>
  screen
    .root!.queryAll((node) => node.type === 'RNSScreenStackHeaderConfig')
    .map((node) => node.props.title as string);

// Without a title an iPhone names it after the route: "(tabs)".
it.each<[string, Partial<AppSettings>, string, Href, string]>([
  ['a tab', { onboarded: true }, '/', '/about', en.about.title],
  [
    'the first setup',
    { languageConfirmed: true },
    '/onboarding/location',
    '/location-search',
    en.location.chooseCity,
  ],
])('names the way back to %s after the app', async (_, saved, from, to, title) => {
  const db = await newDatabase();
  await saveAppSetting(db, 'language', 'en');
  for (const [key, value] of Object.entries(saved)) {
    await saveAppSetting(db, key as keyof AppSettings, value);
  }
  await openApp();
  await waitFor(() => expect(pathname()).toBe(from));
  await act(async () => router.push(to));
  expect(titles().slice(-2)).toEqual([en.app.name, title]);
});
