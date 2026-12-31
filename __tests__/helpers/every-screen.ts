import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { act, cleanup, screen, waitFor } from 'expo-router/testing-library';
import { I18nManager } from 'react-native';

import { saveAppSetting, saveCalculation, saveLocation } from '@/db/settings-repository';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';

import { openApp, pathname } from './open-app';
import { newDatabase } from './whole-app';

jest.mock('expo-sqlite', () => jest.requireActual('./whole-app').sqliteMock);
jest.mock('expo-notifications', () => ({
  ...jest.requireActual('./fake-notifications'),
  setNotificationHandler: () => {},
  getPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  getAllScheduledNotificationsAsync: async () => [],
}));
jest.mock('expo-splash-screen', () => jest.requireActual('./quiet-platform').splashMock);
jest.mock('@/features/azkar/content', () => jest.requireActual('./azkar-fixture').contentMock);
jest.mock('@/features/notifications/background-task', () => ({ registerTopUp: async () => {} }));
jest.mock('@/features/notifications/sync', () => ({
  ...jest.requireActual('./quiet-platform').syncMock,
  afterSyncs: <T>(action: () => Promise<T>) => action(),
}));
// A phone that can choose sounds, as otherwise that screen has little on it.
jest.mock('../../modules/werd-sounds', () => ({
  WerdSounds: { canChoose: true, canUseFiles: true, soundExists: async () => true },
}));

/** What fills the brackets of a route, and one address for each value worth opening. */
const PARAMETERS: Record<string, string[]> = {
  '/azkar/[list]': [
    '/azkar/morning-evening',
    '/azkar/after-prayer',
    '/azkar/waking',
    '/azkar/favorites',
    '/azkar/my-werd',
    '/azkar/gone',
  ],
  '/library/[node]': ['/library/ch-1', '/library/sec-1', '/library/gone'],
};

/** Every route in src/app, read from the folder, so that a new screen is opened too. */
export function addresses(): string[] {
  const root = join(__dirname, '../../src/app');
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tsx') && !file.endsWith('_layout.tsx'))
    .map((file) =>
      relative(root, join(root, file))
        .split(sep)
        .join('/')
        .replace(/\.tsx$/, ''),
    )
    .map((file) => `/${file.replace(/\([^)]*\)\//g, '')}`.replace(/\/index$/, '') || '/')
    .flatMap((route) => {
      if (!route.includes('[')) return [route];
      if (!PARAMETERS[route]) throw new Error(`Give ${route} an address in every-screen.ts`);
      return PARAMETERS[route];
    });
}

async function someoneInCairo(language: 'ar' | 'en') {
  const db = await newDatabase();
  await saveAppSetting(db, 'language', language);
  await saveAppSetting(db, 'languageConfirmed', true);
  await saveAppSetting(db, 'onboarded', true);
  await saveLocation(db, {
    latitude: 30.06,
    longitude: 31.25,
    cityId: null,
    countryCode: 'EG',
    displayName: 'Cairo, Egypt',
    displayNameAr: null,
    timeZone: 'Africa/Cairo',
    source: 'manual',
  });
  await saveCalculation(db, {
    methodId: 'Egyptian',
    asrMethod: 'standard',
    highLatitudeRule: 'recommended',
    adjustmentsMinutes: {},
  });
}

/** All the words on screen, those a screen reader says included. */
function words(): string[] {
  const found: string[] = [];
  const walk = (node: unknown) => {
    if (typeof node === 'string') found.push(node);
    if (Array.isArray(node)) node.forEach(walk);
    if (!node || typeof node !== 'object' || Array.isArray(node)) return;
    const { props, children } = node as { props?: Record<string, unknown>; children?: unknown };
    for (const name of ['accessibilityLabel', 'accessibilityHint', 'aria-label', 'placeholder']) {
      const value = props?.[name];
      if (typeof value === 'string') found.push(value);
    }
    walk(children);
  };
  walk(screen.toJSON());
  return found;
}

/** Text that was never filled in or never found: `{{count}}`, `azkar.empty`, undefined, NaN. */
const BROKEN = /\{\{|\bundefined\b|\bNaN\b|\[object |^[a-z][A-Za-z-]*(\.[A-Za-z][A-Za-z-]*)+$/;

/** One test for each language and address, on the platform of the Jest project that runs it. */
export function opensEveryScreen(): void {
  // Reading every screen's code takes a minute or more on a busy machine with an empty cache.
  beforeAll(async () => {
    await newDatabase();
    await openApp();
    await cleanup();
  }, 240_000);

  afterEach(() => jest.restoreAllMocks());

  describe.each(['en', 'ar'] as const)('in %s', (language) => {
    // Home lies under every other screen, so its words do not show that one was drawn.
    let onHome = new Set<string>();

    it.each(['/', ...addresses().filter((address) => address !== '/')])(
      'opens %s',
      async (address) => {
        jest.replaceProperty(I18nManager, 'isRTL', language === 'ar');
        // The pager cannot turn a page in the test renderer, or lay out right to left, and says so.
        jest.spyOn(console, 'error').mockImplementation(() => {});
        jest.spyOn(console, 'warn').mockImplementation(() => {});
        await someoneInCairo(language);
        await openApp(address);
        await waitFor(() => {
          expect(words().filter((word) => !onHome.has(word)).length).toBeGreaterThan(0);
        });
        await act(async () => {});

        expect(pathname()).toBe(address);
        const strings = language === 'ar' ? ar : en;
        expect(words()).not.toContain(strings.startup.title);
        expect(words().filter((word) => BROKEN.test(word))).toEqual([]);
        if (address === '/') onHome = new Set(words());
      },
    );
  });
}
