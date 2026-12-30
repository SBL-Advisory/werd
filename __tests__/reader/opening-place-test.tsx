import { act, fireEvent, render, screen, within } from '@testing-library/react-native';

import AzkarReader from '@/app/azkar/[list]';
import type { Database } from '@/db/types';
import { attachAzkarDatabase, useAzkar } from '@/features/azkar/azkar-store';
import { PLACE_LIMIT } from '@/features/azkar/use-opening-place';
import { en } from '@/i18n/en';
import { readyI18n } from '@/i18n';
import { useSettings } from '@/state/settings-store';

import { fixtureBundle, zikr } from '../helpers/azkar-fixture';
import { listOnScreen } from '../helpers/list-on-screen';

const TOTAL = 40;
const mockIds = Array.from({ length: 40 }, (_, i) => `dorar-${i + 1}`);
const mockBundle = {
  ...fixtureBundle(),
  items: mockIds.map((id) => zikr(id, { count: 1 })),
  collections: [{ id: 'sleep' as const, itemIds: mockIds }],
};

jest.setTimeout(60_000);
jest.mock('@/features/azkar/content', () => ({ azkarBundle: () => mockBundle }));
jest.mock('@/db/azkar-repository', () => ({
  saveCount: async () => {},
  clearCount: async () => {},
}));
jest.mock('@/features/location/device-location', () => ({ deviceTimeZone: () => 'UTC' }));
jest.mock('expo-router', () => ({
  router: { push: () => {} },
  Stack: {
    Screen: ({ options }: { options: { headerRight?: () => React.ReactNode } }) =>
      options.headerRight?.() ?? null,
  },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({ list: 'sleep' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

/** From a short zikr to one of several screens, as they are at the largest text sizes. */
const rowHeight = (number: number) => 320 + ((number * 7919) % 13) * 290;
const SCREEN = 700;

const finished = (count: number, from = 0) =>
  Object.fromEntries(mockIds.slice(from, from + count).map((id) => [id, 1]));

async function open(counts: Record<string, number>, loaded = true) {
  useAzkar.setState({ loaded, progress: { 'sleep|2026-06-10|': counts } });
  const list = listOnScreen({ height: SCREEN, header: 120, rowHeight });
  await render(<AzkarReader />);
  await listDrawn();
  return list;
}

/** The screen comes first, and the list right after it. */
const listDrawn = () => act(async () => jest.advanceTimersByTime(0));

/** Whether a finger reaches the list. */
const touchable = () =>
  screen.container.queryAll((node) => 'onTouchStart' in node.props)[0]!.props.pointerEvents !==
  'none';

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2026-06-10T20:00:00Z') });
  await readyI18n('en');
  useSettings.setState({ language: 'en' });
  attachAzkarDatabase({} as Database);
  useAzkar.setState({ progress: {}, counted: {}, favorites: [], myWerd: [] });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it.each([1, 13, 33, 38])('opens a list with %i finished at the first zikr left', async (done) => {
  const list = await open(finished(done));
  expect(list.seen()).toBe(false);
  expect(touchable()).toBe(false);
  await list.settle();
  expect(list.seen()).toBe(true);
  expect(touchable()).toBe(true);
  // One move, not a slide, and exactly there: only the gap above the card shows.
  expect(list.moves).toHaveLength(1);
  expect(list.moves[0]!.animated).toBe(false);
  expect(list.onScreen().get(done + 1)).toBe(12);
});

it('does not jump on the way back up', async () => {
  const list = await open(finished(33));
  await list.settle();
  for (let number = 33; number > 25; number--) {
    const before = list.onScreen().get(number)!;
    await list.drag(list.offset() + before);
    await list.settle();
    expect(list.onScreen().get(number)).toBe(0);
  }
  expect(list.moves).toHaveLength(1);
});

it.each([
  ['nothing is finished', {}],
  ['all of it is finished', finished(TOTAL)],
  ['the first zikr is left, with later ones finished', finished(20, 5)],
])('opens at the top when %s', async (_, counts) => {
  const list = await open(counts);
  expect(list.seen()).toBe(true);
  await list.settle();
  expect(list.moves).toHaveLength(0);
  expect(list.offset()).toBe(0);
});

it('stays where it is once it is open', async () => {
  const list = await open(finished(13));
  await list.settle();
  await list.drag(200);
  await act(async () => {
    useAzkar.setState({ progress: { 'sleep|2026-06-10|': finished(20) } });
  });
  await list.settle();
  expect(list.moves).toHaveLength(1);
  expect(list.offset()).toBe(200);
});

it('is never left unseen, even if the cards are not measured', async () => {
  const list = await open(finished(13));
  await act(async () => jest.advanceTimersByTime(PLACE_LIMIT));
  expect(list.seen()).toBe(true);
});

describe('while the counts are still being read', () => {
  it('waits for them, and then opens in the right place', async () => {
    const list = await open({}, false);
    expect(screen.queryByText(/Wording/)).toBeNull();
    await act(async () => {
      useAzkar.setState({ loaded: true, progress: { 'sleep|2026-06-10|': finished(13) } });
    });
    await listDrawn();
    await list.settle();
    expect(list.onScreen().get(14)).toBe(12);
  });

  it('shows the azkar anyway when that takes long, and does not move them later', async () => {
    const list = await open({}, false);
    await act(async () => jest.advanceTimersByTime(500));
    expect(screen.getAllByText(/Wording/).length).toBeGreaterThan(0);
    await act(async () => {
      useAzkar.setState({ loaded: true, progress: { 'sleep|2026-06-10|': finished(13) } });
    });
    await list.settle();
    expect(list.moves).toHaveLength(0);
  });
});

it('keeps the references open when their card was scrolled far away', async () => {
  const list = await open(finished(13));
  await list.settle();
  // A card below those that are drawn from the start and stay.
  const far = 22;
  const goTo = async (number: number) => {
    for (let i = 0; i < 40 && list.onScreen().get(number) !== 0; i++) {
      const rows = list.onScreen();
      const nearest = [...rows].reduce((a, b) => (Math.abs(b[1]) < Math.abs(a[1]) ? b : a))[0];
      const step = number > nearest ? 1500 : -1500;
      await list.drag(list.offset() + (rows.get(number) ?? step));
      await list.settle();
    }
    expect(list.onScreen().get(number)).toBe(0);
  };
  const reference = new RegExp(`Reference for dorar-${far}$`);
  const card = () => screen.getByRole('header', { name: `Zikr ${far} of ${TOTAL}` }).parent!;

  await goTo(far);
  await fireEvent.press(within(card()).getByRole('button', { name: en.azkar.references }));
  expect(screen.getByText(reference)).toBeTruthy();
  await goTo(35);
  expect(screen.queryByText(reference)).toBeNull();
  await goTo(far);
  expect(screen.getByText(reference)).toBeTruthy();
});

describe('undo', () => {
  const undo = () => fireEvent.press(screen.getByRole('button', { name: en.azkar.undo }));
  const ROUND = 'sleep|2026-06-10|';
  const counted = (numbers: number[]) =>
    useAzkar.setState({ counted: { [ROUND]: numbers.map((number) => `dorar-${number}`) } });
  const count = (number: number) => useAzkar.getState().progress[ROUND]?.[`dorar-${number}`] ?? 0;

  it('goes to zikr that were never drawn since the list was opened again', async () => {
    counted([38, 39, 40]);
    const list = await open(finished(TOTAL));
    await list.settle();
    for (const number of [40, 39, 38]) {
      expect(list.onScreen().has(38)).toBe(number < 40);
      await undo();
      for (let i = 0; i < 4; i++) await list.settle();
      expect(count(number)).toBe(0);
      // At the top, or as near to it as the end of the list allows.
      const top = list.onScreen().get(number)!;
      expect(top === 12 || list.counterSeen(number)).toBe(true);
      expect(top).toBeGreaterThanOrEqual(0);
    }
  });

  it.each([
    ['drags the list', 'scrollBeginDrag'],
    ['puts a finger on the list', 'touchStart'],
  ])('leaves the way to it as soon as the reader %s', async (_, event) => {
    counted([40]);
    const list = await open(finished(TOTAL));
    await list.settle();
    await undo();
    const [scroller] = screen.container.queryAll((node) => node.type === 'RCTScrollView');
    await fireEvent(scroller!, event);
    const moves = list.moves.length;
    await list.settle();
    expect(list.moves).toHaveLength(moves);
  });

  it('is not possible before the list stands where it opens', async () => {
    counted([5]);
    const list = await open(finished(13));
    await undo();
    expect(count(5)).toBe(1);
    await list.settle();
    await undo();
    await list.settle();
    expect(count(5)).toBe(0);
    expect(list.onScreen().get(5)).toBe(12);
  });
});
