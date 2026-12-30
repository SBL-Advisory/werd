import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { getLocales } from 'expo-localization';

import { saveAppSetting } from '@/db/settings-repository';
import { en } from '@/i18n/en';

import { openApp, pathname } from '../helpers/open-app';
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

const errors: string[] = [];
const back = () => act(async () => router.back());

/** Two taps on the same spot, the second before the screen has changed. */
async function doubleTap(name: string | RegExp) {
  const row = (await screen.findAllByRole('button', { name })).at(-1)!;
  await fireEvent.press(row);
  await fireEvent.press(row);
}

it('opens a screen once, however quickly its row is tapped twice', async () => {
  jest
    .mocked(getLocales)
    .mockReturnValue([{ languageCode: 'en', regionCode: 'US' }] as unknown as ReturnType<
      typeof getLocales
    >);
  // The pager of the tabs is not a native view in a test, and says so when the tab changes.
  jest.spyOn(console, 'error').mockImplementation((...said) => errors.push(said.join(' ')));
  const db = await newDatabase();
  await saveAppSetting(db, 'language', 'en');
  await saveAppSetting(db, 'onboarded', true);
  await openApp();
  await act(async () => router.navigate('/azkar'));

  await doubleTap(new RegExp(`^${en.azkar.lists.sleep}`));
  expect(pathname()).toBe('/azkar/sleep');
  // The reader's header is part of the stack, not of the screen.
  expect(await screen.findByRole('button', { name: en.azkar.undo })).toBeTruthy();
  await back();
  expect(pathname()).toBe('/azkar');

  await doubleTap(new RegExp(`^${en.azkar.library}`));
  await doubleTap('Chapter one');
  expect(pathname()).toBe('/library/ch-1');
  await doubleTap('Section one');
  expect(pathname()).toBe('/azkar/library:sec-1');
  await back();
  expect(pathname()).toBe('/library/ch-1');
  await back();
  expect(pathname()).toBe('/library');
  await back();
  expect(pathname()).toBe('/azkar');

  await act(async () => router.navigate('/settings'));
  await doubleTap(new RegExp(`^${en.about.title}`));
  expect(pathname()).toBe('/about');
  await back();
  expect(pathname()).toBe('/settings');
  expect(errors.filter((said) => !said.includes('dispatchCommand'))).toEqual([]);
});
