import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';

import AzkarReader from '@/app/azkar/[list]';
import type { Database } from '@/db/types';
import { attachAzkarDatabase, useAzkar } from '@/features/azkar/azkar-store';
import { en } from '@/i18n/en';
import { readyI18n } from '@/i18n';
import { useSettings } from '@/state/settings-store';

import { fixtureBundle, zikr } from '../helpers/azkar-fixture';

const mockBundle = {
  ...fixtureBundle(),
  items: [zikr('dorar-1', { count: 2 }), zikr('dorar-2', { count: 1 })],
  collections: [
    { id: 'sleep' as const, itemIds: ['dorar-1', 'dorar-2'] },
    { id: 'morning-evening' as const, itemIds: ['dorar-1', 'dorar-2'] },
  ],
};

// The first test loads the whole reader, which takes long on a busy machine.
jest.setTimeout(30_000);

let mockParams: Record<string, string> = {};
const mockSaved = jest.fn();
jest.mock('@/features/azkar/content', () => ({ azkarBundle: () => mockBundle }));
jest.mock('@/db/azkar-repository', () => ({
  saveCount: async (_: unknown, round: unknown, itemId: string, count: number) =>
    mockSaved(round, itemId, count),
}));
jest.mock('@/features/location/device-location', () => ({ deviceTimeZone: () => 'UTC' }));
jest.mock('expo-router', () => ({
  router: { push: () => {} },
  Stack: { Screen: () => null },
  useIsFocused: () => true,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

let appState: (state: 'active' | 'background') => void;

const counters = () =>
  screen.queryAllByRole('button', { name: new RegExp(en.azkar.tapToCount) }).length;
const tap = () =>
  fireEvent.press(screen.getAllByRole('button', { name: new RegExp(en.azkar.tapToCount) })[0]!);
/** Moves the clock, then lets the screen catch up. */
const pass = (minutes: number) =>
  act(async () => {
    jest.setSystemTime(Date.now() + minutes * 60_000);
    jest.advanceTimersByTime(1000);
  });
/** Leaves the app for some minutes and comes back. */
async function away(minutes: number) {
  await act(async () => appState('background'));
  await pass(minutes);
  await act(async () => appState('active'));
}

/** Opens the reader at a time. Without a location, evening starts at 15:00 and morning at 03:00. */
async function openAt(time: string, params: Record<string, string>) {
  jest.useFakeTimers({ now: new Date(time) });
  mockParams = params;
  await render(<AzkarReader />);
}

beforeEach(async () => {
  await readyI18n('en');
  mockSaved.mockReset();
  const listeners = new Set<(state: 'active' | 'background') => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    listeners.add(listener as never);
    return { remove: () => listeners.delete(listener as never) } as never;
  });
  appState = (state) => [...listeners].forEach((listener) => listener(state));
  useSettings.setState({ language: 'en', location: null, calculation: null });
  attachAzkarDatabase({} as Database);
  useAzkar.setState({ loaded: true, progress: {}, favorites: [], myWerd: [] });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('goes on counting the same night across midnight', async () => {
  await openAt('2026-06-10T23:59:30Z', { list: 'sleep' });
  await tap();
  await pass(2);
  await tap();
  const night = { listId: 'sleep', day: '2026-06-10', part: '' };
  expect(mockSaved.mock.calls.map(([round, ...rest]) => [round.day, ...rest])).toEqual([
    [night.day, 'dorar-1', 1],
    [night.day, 'dorar-1', 2],
  ]);
  expect(counters()).toBe(1);
});

it('stays on the morning azkar when Asr comes in while they are read', async () => {
  await openAt('2026-06-10T14:58:00Z', { list: 'morning-evening' });
  await tap();
  await pass(5);
  await tap();
  expect(mockSaved.mock.calls.map(([round]) => round.part)).toEqual(['morning', 'morning']);
});

it('opens the evening azkar uncounted after the morning ones were finished', async () => {
  await openAt('2026-06-10T08:00:00Z', { list: 'morning-evening' });
  await tap();
  await tap();
  await tap();
  expect(counters()).toBe(0);
  await screen.unmount();
  await openAt('2026-06-10T16:00:00Z', { list: 'morning-evening' });
  expect(counters()).toBe(2);
});

describe('left open and come back to', () => {
  it('starts the new round when the old one was finished', async () => {
    await openAt('2026-06-10T14:55:00Z', { list: 'morning-evening' });
    await tap();
    await tap();
    await tap();
    await away(2);
    // Its own round is not over yet.
    expect(counters()).toBe(0);
    await away(5);
    expect(counters()).toBe(2);
    await tap();
    expect(mockSaved.mock.lastCall![0].part).toBe('evening');
  });

  it('keeps a list half read for a short while, not until the next day', async () => {
    await openAt('2026-06-10T14:58:00Z', { list: 'morning-evening' });
    await tap();
    await tap();
    await away(10);
    expect(counters()).toBe(1);
    await away(24 * 60);
    expect(counters()).toBe(2);
    await tap();
    expect(mockSaved.mock.lastCall![0]).toMatchObject({ day: '2026-06-11', part: 'evening' });
  });
});

it('opens the evening azkar from a reminder that came before Asr', async () => {
  await openAt('2026-06-10T14:00:00Z', {
    list: 'morning-evening',
    day: '2026-06-10',
    part: 'evening',
  });
  await tap();
  expect(mockSaved.mock.lastCall![0].part).toBe('evening');
});
