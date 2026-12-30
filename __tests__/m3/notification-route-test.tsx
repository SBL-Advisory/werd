import { router, useNavigationContainerRef } from 'expo-router';
import { act, screen, waitFor } from 'expo-router/testing-library';

import { saveAppSetting } from '@/db/settings-repository';
import { en } from '@/i18n/en';

import * as fake from '../helpers/fake-notifications';
import { openApp, pathname } from '../helpers/open-app';
import { newDatabase } from '../helpers/whole-app';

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

/** The container of the app under test, for its stack of screens. */
let navigation: ReturnType<typeof useNavigationContainerRef>;
jest.mock('@/features/azkar/use-azkar', () => ({
  ...jest.requireActual('@/features/azkar/use-azkar'),
  // Drawn once in the root layout: the one place a test can read the navigation from.
  useAzkarDay: () => mockReadNavigation(),
}));
function mockReadNavigation() {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  navigation = useNavigationContainerRef();
}

/** The screens of the app's stack, from the bottom. */
const screens = () => navigation.getRootState().routes[0]?.state?.routes.map((r) => r.name);

const tap = (identifier: string) => act(async () => fake.tapNotification(identifier));

async function openHome() {
  const db = await newDatabase();
  await saveAppSetting(db, 'language', 'en');
  await saveAppSetting(db, 'onboarded', true);
  await openApp();
  await waitFor(() => expect(pathname()).toBe('/'));
}

// The pager cannot turn a page in the test renderer, and says so.
beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => jest.restoreAllMocks());

it('opens the prayer times and the reminders over one set of tabs, however often', async () => {
  await openHome();
  await act(async () => router.push('/library'));
  await act(async () => router.push('/about'));
  for (let day = 10; day < 13; day++) {
    await tap(`prayer:fajr:2026-03-${day}`);
    expect(pathname()).toBe('/prayer');
    expect(screens()).toEqual(['(tabs)']);
    await tap(`reminder:morning:2026-03-${day}`);
    expect(pathname()).toBe('/azkar/morning-evening');
    expect(screens()).toEqual(['(tabs)', 'azkar/[list]']);
    await tap(`reminder:sleep:2026-03-${day}`);
    expect(pathname()).toBe('/azkar/sleep');
    expect(screens()).toEqual(['(tabs)', 'azkar/[list]']);
  }
});

it('opens the reader over the tabs when the tap starts the app', async () => {
  const db = await newDatabase();
  await saveAppSetting(db, 'language', 'en');
  await saveAppSetting(db, 'onboarded', true);
  fake.tapNotification('reminder:sleep:2026-03-10');
  await openApp();
  await waitFor(() => expect(pathname()).toBe('/azkar/sleep'));
  expect(screens()).toEqual(['(tabs)', 'azkar/[list]']);
});

it('does nothing for a test notification', async () => {
  await openHome();
  await act(async () => router.push('/about'));
  await tap('test');
  expect(pathname()).toBe('/about');
});

it('leaves the last step of onboarding, not only covers it', async () => {
  const db = await newDatabase();
  await saveAppSetting(db, 'language', 'en');
  await openApp();
  await waitFor(() => expect(pathname()).toBe('/onboarding'));
  for (const step of ['location', 'method', 'notifications'] as const) {
    await act(async () => router.push(`/onboarding/${step}`));
  }
  await waitFor(() => expect(screen.getByText(en.notifications.onboardingTitle)).toBeTruthy());
  const { useSettings } = jest.requireActual('@/state/settings-store');
  await act(async () => useSettings.getState().setSetting('onboarded', true));
  await tap('prayer:fajr:2026-03-10');
  expect(pathname()).toBe('/prayer');
  expect(screens()).toEqual(['(tabs)']);
});
