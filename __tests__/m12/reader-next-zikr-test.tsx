import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FlatList } from 'react-native';

import AzkarReader from '@/app/azkar/[list]';
import type { Database } from '@/db/types';
import { attachAzkarDatabase, useAzkar } from '@/features/azkar/azkar-store';
import { DONE_PAUSE } from '@/features/azkar/use-scroll-to-next';
import { ar } from '@/i18n/ar';
import { readyI18n } from '@/i18n';
import { useSettings } from '@/state/settings-store';

import { fixtureBundle, zikr } from '../helpers/azkar-fixture';

const mockBundle = {
  ...fixtureBundle(),
  items: [
    zikr('dorar-1', { evidence: 'Evidence one' }),
    zikr('dorar-2', { count: 2, evidence: 'Evidence two' }),
    zikr('dorar-3', { count: 1 }),
  ],
  collections: [{ id: 'sleep' as const, itemIds: ['dorar-1', 'dorar-2', 'dorar-3'] }],
};

let mockList = 'sleep';
/** The night of the tenth, in the zone the tests set. */
const ROUND = 'sleep|2026-06-10|';
jest.mock('@/features/azkar/content', () => ({ azkarBundle: () => mockBundle }));
jest.mock('@/db/azkar-repository', () => ({
  saveCount: async () => {},
  setFavorite: async () => {},
}));
jest.mock('expo-router', () => ({
  router: { push: () => {} },
  Stack: { Screen: () => null },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({ list: mockList }),
}));
jest.mock('@/features/location/device-location', () => ({ deviceTimeZone: () => 'UTC' }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

/** The counter of the first zikr not finished yet, or of a later one. */
const counter = (unfinished = 0) =>
  screen.getAllByRole('button', { name: new RegExp(ar.azkar.tapToCount) })[unfinished]!;
const tap = (unfinished?: number) => fireEvent.press(counter(unfinished));
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

let scrollToIndex: jest.SpyInstance;

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2026-06-10T20:00:00Z') });
  mockList = 'sleep';
  scrollToIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => {});
  await readyI18n('ar');
  useSettings.setState({ language: 'ar' });
  attachAzkarDatabase({} as Database);
  useAzkar.setState({
    loaded: true,
    progress: { [ROUND]: { 'dorar-1': 2 } },
    favorites: ['dorar-1', 'dorar-2'],
    myWerd: [],
  });
  await render(<AzkarReader />);
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('brings the next zikr to the top once the count is finished', async () => {
  await tap();
  expect(scrollToIndex).not.toHaveBeenCalled();
  await wait(DONE_PAUSE);
  expect(scrollToIndex).toHaveBeenCalledTimes(1);
  expect(scrollToIndex).toHaveBeenCalledWith(expect.objectContaining({ index: 1 }));
});

it('stays while there is more to count', async () => {
  await tap(1);
  await wait(DONE_PAUSE * 4);
  expect(scrollToIndex).not.toHaveBeenCalled();
});

it('stays on the last zikr', async () => {
  await tap(2);
  await wait(DONE_PAUSE * 4);
  expect(scrollToIndex).not.toHaveBeenCalled();
});

it('keeps the evidence and the references closed', async () => {
  await tap();
  await wait(DONE_PAUSE * 4);
  expect(screen.queryAllByRole('button', { expanded: true })).toHaveLength(0);
  expect(screen.queryByText(/Evidence/)).toBeNull();
  expect(screen.queryByText(/Reference for/)).toBeNull();
});

it('leaves the list alone when the reader starts to scroll', async () => {
  await tap();
  const [scroller] = screen.container.queryAll((node) => node.type === 'RCTScrollView');
  await fireEvent(scroller!, 'scrollBeginDrag');
  await wait(DONE_PAUSE * 4);
  expect(scrollToIndex).not.toHaveBeenCalled();
});

it('stops when the reader leaves the list', async () => {
  await tap();
  await screen.unmount();
  await wait(DONE_PAUSE * 4);
  expect(scrollToIndex).not.toHaveBeenCalled();
});

it('tries again when the next card is not laid out yet', async () => {
  // Nothing is measured in a test, so the real method reports a failure each time.
  scrollToIndex.mockRestore();
  scrollToIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex');
  await tap();
  await wait(DONE_PAUSE);
  expect(scrollToIndex).toHaveBeenCalledTimes(1);
  await wait(DONE_PAUSE);
  expect(scrollToIndex).toHaveBeenCalledTimes(2);
});

it('does not scroll past the end when the finished favorite is removed meanwhile', async () => {
  await screen.unmount();
  mockList = 'favorites';
  useAzkar.setState({ progress: { 'favorites|2026-06-10|': { 'dorar-1': 2 } } });
  await render(<AzkarReader />);
  await tap();
  await act(async () => useAzkar.setState({ favorites: ['dorar-2'] }));
  await wait(DONE_PAUSE * 4);
  expect(scrollToIndex).not.toHaveBeenCalled();
});
