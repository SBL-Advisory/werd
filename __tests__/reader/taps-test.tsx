import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Alert, FlatList, Vibration } from 'react-native';

import AzkarReader from '@/app/azkar/[list]';
import type { Database } from '@/db/types';
import { attachAzkarDatabase, useAzkar } from '@/features/azkar/azkar-store';
import { DONE_PAUSE, IN_PLACE, RUN_GAP, SLIDE } from '@/features/azkar/use-scroll-to-next';
import { en } from '@/i18n/en';
import { AWAKE_MS } from '@/hooks/use-stay-awake';
import { readyI18n } from '@/i18n';
import { useSettings } from '@/state/settings-store';

import { fixtureBundle, zikr } from '../helpers/azkar-fixture';
import { placesOnScreen } from '../helpers/places-on-screen';

const IDS = ['dorar-1', 'dorar-2', 'dorar-3', 'dorar-4'];
const mockBundle = {
  ...fixtureBundle(),
  items: [
    zikr('dorar-1', { count: 3, evidence: 'Evidence one' }),
    zikr('dorar-2', { count: 3 }),
    zikr('dorar-3', { count: 1 }),
    zikr('dorar-4', { count: 1 }),
  ],
  collections: [{ id: 'sleep' as const, itemIds: ['dorar-1', 'dorar-2', 'dorar-3', 'dorar-4'] }],
};
const ROUND = 'sleep|2026-06-10|';

jest.setTimeout(30_000);
const mockOptions = jest.fn();
const mockSaved = jest.fn();
const mockAwake = new Set<string>();
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: async (tag: string) => void mockAwake.add(tag),
  deactivateKeepAwake: async (tag: string) => void mockAwake.delete(tag),
}));
jest.mock('@/features/azkar/content', () => ({ azkarBundle: () => mockBundle }));
jest.mock('@/db/azkar-repository', () => ({
  saveCount: async (_db: unknown, _round: unknown, id: string, count: number) =>
    mockSaved(id, count),
  clearCount: async (_db: unknown, _round: unknown, id: string) => mockSaved(id, 0),
  resetRound: async () => {},
  setFavorite: async () => {},
}));
jest.mock('@/features/location/device-location', () => ({ deviceTimeZone: () => 'UTC' }));
jest.mock('expo-router', () => ({
  router: { push: () => {} },
  Stack: {
    Screen: ({ options }: { options: { headerRight?: () => React.ReactNode } }) => {
      mockOptions(options);
      return options.headerRight?.() ?? null;
    },
  },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({ list: 'sleep' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
const counts = () => useAzkar.getState().progress[ROUND] ?? {};
const button = (name: string, place = 0) => screen.getAllByRole('button', { name })[place]!;
/** The counter on a card, whatever it says. */
const counterOf = (number: number) =>
  screen.getAllByRole('button', { name: /^(Counted|Done)/ })[number - 1]!;

/** What the whole list hears of a finger, before and beside the button under it. */
const area = () => screen.container.queryAll((node) => 'onTouchStart' in node.props)[0]!;

/** What takes a touch before the button under it: the card around that button. */
function takes(target: ReturnType<typeof counterOf>): boolean {
  let node: typeof target | null = target;
  while (node && !('onStartShouldSetResponderCapture' in node.props)) node = node.parent;
  return node?.props.onStartShouldSetResponderCapture() ?? false;
}

/** A finger comes down on something and goes up again. */
async function touch(target: ReturnType<typeof counterOf>) {
  let taken = false;
  await act(async () => {
    area().props.onTouchStart();
    taken = takes(target);
  });
  if (!taken) await fireEvent.press(target);
}
const tap = (number: number) => touch(counterOf(number));

let scrollToIndex: jest.SpyInstance;
let vibrate: jest.SpyInstance;
let announce: jest.SpyInstance;

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2026-06-10T20:00:00Z') });
  scrollToIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => {});
  vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  // Both are mocks of the preset, which keep their calls.
  vibrate.mockClear();
  announce.mockClear();
  mockOptions.mockReset();
  mockSaved.mockReset();
  mockAwake.clear();
  placesOnScreen(() => undefined);
  await readyI18n('en');
  useSettings.setState({ language: 'en', azkarVibration: true });
  attachAzkarDatabase({} as Database);
  useAzkar.setState({
    loaded: true,
    progress: {},
    counted: {},
    favorites: [],
    myWerd: [],
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

/** Counts the first zikr to its end. */
async function finishFirst() {
  await tap(1);
  await tap(1);
  await tap(1);
  expect(counts()).toEqual({ 'dorar-1': 3 });
}

describe('taps that go on after the last count', () => {
  beforeEach(() => render(<AzkarReader />));

  it('keep the list still, and it moves once they stop', async () => {
    await finishFirst();
    for (let i = 0; i < 10; i++) {
      await wait(360);
      await tap(1);
    }
    expect(scrollToIndex).not.toHaveBeenCalled();
    await wait(DONE_PAUSE);
    expect(scrollToIndex).toHaveBeenCalledTimes(1);
    expect(scrollToIndex).toHaveBeenCalledWith(expect.objectContaining({ index: 1 }));
    expect(counts()).toEqual({ 'dorar-1': 3 });
  });

  it.each([500, 700, 900])(
    'count nothing on the zikr that came under the finger, at one tap in %i ms',
    async (gap) => {
      await finishFirst();
      const inPlace = Date.now() + DONE_PAUSE + SLIDE + IN_PLACE;
      for (; Date.now() + gap < inPlace; await tap(2)) await wait(gap);
      expect(scrollToIndex).toHaveBeenCalledTimes(1);
      expect(counts()).toEqual({ 'dorar-1': 3 });
      // It has been in its place for long enough now, however fast the taps are.
      await wait(gap);
      await tap(2);
      expect(counts()).toEqual({ 'dorar-1': 3, 'dorar-2': 1 });
      await wait(200);
      await tap(2);
      expect(counts()).toEqual({ 'dorar-1': 3, 'dorar-2': 2 });
    },
  );

  it('end at a pause of a second', async () => {
    await finishFirst();
    await wait(600);
    await tap(2);
    await wait(RUN_GAP);
    await tap(2);
    expect(counts()).toEqual({ 'dorar-1': 3, 'dorar-2': 1 });
  });

  it('end when the reader drags the list', async () => {
    await finishFirst();
    await wait(600);
    const [scroller] = screen.container.queryAll((node) => node.type === 'RCTScrollView');
    await act(async () => void takes(counterOf(2)));
    await fireEvent(scroller!, 'scrollBeginDrag');
    await wait(300);
    await tap(2);
    expect(counts()).toEqual({ 'dorar-1': 3, 'dorar-2': 1 });
  });

  it('are not those on another card than the two', async () => {
    await finishFirst();
    await wait(600);
    await tap(3);
    expect(counts()).toEqual({ 'dorar-1': 3, 'dorar-3': 1 });
  });

  it('press no other button that came under the finger', async () => {
    await finishFirst();
    await wait(700);
    await touch(button(en.azkar.favorite, 1));
    expect(useAzkar.getState().favorites).toEqual([]);
    await wait(RUN_GAP);
    await touch(button(en.azkar.favorite, 1));
    expect(useAzkar.getState().favorites).toEqual(['dorar-2']);
  });

  it('count nothing with a screen reader either, which presses without a touch', async () => {
    await finishFirst();
    await wait(700);
    await fireEvent.press(counterOf(2));
    expect(counts()).toEqual({ 'dorar-1': 3 });
  });

  it('do not hold up azkar said once, each counted when it was read', async () => {
    await finishFirst();
    for (const number of [2, 2, 2, 3, 4]) {
      await wait(RUN_GAP);
      await tap(number);
    }
    expect(counts()).toEqual({ 'dorar-1': 3, 'dorar-2': 3, 'dorar-3': 1, 'dorar-4': 1 });
  });
});

describe('the pause before the list moves', () => {
  beforeEach(() => render(<AzkarReader />));

  it.each([
    ['the star', () => touch(button(en.azkar.favorite))],
    ['the evidence', () => touch(button(en.azkar.evidence))],
    ['the references of the next card', () => touch(button(en.azkar.references, 1))],
    ['the star, with a screen reader', () => fireEvent.press(button(en.azkar.favorite))],
    ['the evidence, with a screen reader', () => fireEvent.press(button(en.azkar.evidence))],
    ['the text', () => act(async () => area().props.onTouchStart())],
  ])('ends when the reader touches %s', async (_, press) => {
    await finishFirst();
    await wait(200);
    await press();
    await wait(DONE_PAUSE * 4);
    expect(scrollToIndex).not.toHaveBeenCalled();
  });

  it('ends at a tap on another counter in view, which counts', async () => {
    await finishFirst();
    await wait(200);
    await tap(2);
    expect(counts()).toEqual({ 'dorar-1': 3, 'dorar-2': 1 });
    await wait(DONE_PAUSE * 4);
    expect(scrollToIndex).not.toHaveBeenCalled();
  });
});

describe('the vibration', () => {
  beforeEach(() => render(<AzkarReader />));

  it('comes once, with the last of several counts', async () => {
    await tap(1);
    await tap(1);
    expect(vibrate).not.toHaveBeenCalled();
    await tap(1);
    await tap(1);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('does not come for a zikr said once', async () => {
    await tap(3);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('can be turned off', async () => {
    useSettings.setState({ azkarVibration: false });
    await finishFirst();
    expect(vibrate).not.toHaveBeenCalled();
  });
});

describe('undo', () => {
  const undo = () => fireEvent.press(button(en.azkar.undo));
  const canUndo = () =>
    screen.queryByRole('button', { name: en.azkar.undo, disabled: false }) !== null;

  it('takes back one count at a time, and saves it', async () => {
    await render(<AzkarReader />);
    expect(canUndo()).toBe(false);
    await tap(1);
    await tap(1);
    await undo();
    expect(counts()).toEqual({ 'dorar-1': 1 });
    await undo();
    // As if it had not been begun.
    expect(useAzkar.getState().progress).toEqual({});
    expect(canUndo()).toBe(false);
    await act(async () => {});
    expect(mockSaved.mock.calls).toEqual([
      ['dorar-1', 1],
      ['dorar-1', 2],
      ['dorar-1', 1],
      ['dorar-1', 0],
    ]);
  });

  it('opens a finished zikr again and brings it back when the list has moved on', async () => {
    await render(<AzkarReader />);
    await finishFirst();
    await wait(DONE_PAUSE);
    await undo();
    expect(counts()).toEqual({ 'dorar-1': 2 });
    expect(scrollToIndex).toHaveBeenLastCalledWith(expect.objectContaining({ index: 0 }));
    expect(announce).toHaveBeenLastCalledWith('Undone. Zikr 1 of 4, counted 2 of 3.');
    // It can be counted at once.
    await tap(1);
    expect(counts()).toEqual({ 'dorar-1': 3 });
  });

  describe('of a zikr that is partly on the screen', () => {
    /** All counters are at this place, in a view from 100 to 800. */
    const counterAt = (top: number) =>
      placesOnScreen((props) =>
        props.onTouchStart ? { top: 100, bottom: 800 } : { top, bottom: top + 110 },
      );
    const countAndUndo = async () => {
      await render(<AzkarReader />);
      await tap(2);
      await wait(RUN_GAP);
      await undo();
      expect(counts()).toEqual({});
    };

    it.each([100, 400, 690])('leaves the list where the counter is seen, at %i', async (top) => {
      counterAt(top);
      await countAndUndo();
      expect(scrollToIndex).not.toHaveBeenCalled();
    });

    it.each([60, 720, 900])('goes to the zikr when it is not, at %i', async (top) => {
      counterAt(top);
      await countAndUndo();
      expect(scrollToIndex).toHaveBeenCalledWith(expect.objectContaining({ index: 1 }));
    });

    it('goes back while the list still slides away from it', async () => {
      counterAt(400);
      await render(<AzkarReader />);
      await finishFirst();
      await wait(DONE_PAUSE + SLIDE / 2);
      await undo();
      expect(scrollToIndex.mock.calls.map(([to]) => to.index)).toEqual([1, 0]);
      await wait(DONE_PAUSE * 4);
      expect(scrollToIndex).toHaveBeenCalledTimes(2);
    });
  });

  it('stops the list from moving on', async () => {
    await render(<AzkarReader />);
    await finishFirst();
    await undo();
    scrollToIndex.mockClear();
    await wait(DONE_PAUSE * 4);
    expect(scrollToIndex).not.toHaveBeenCalled();
  });

  it('is not possible after starting again, nor for counts of another round', async () => {
    useAzkar.setState({
      progress: { [ROUND]: { 'dorar-1': 2 } },
      counted: { 'sleep|2026-06-09|': ['dorar-1'] },
    });
    await render(<AzkarReader />);
    expect(canUndo()).toBe(false);
    await tap(1);
    expect(canUndo()).toBe(true);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await touch(button(en.azkar.reset));
    await act(async () => alert.mock.lastCall![2]![1]!.onPress!());
    expect(counts()).toEqual({});
    expect(canUndo()).toBe(false);
  });
});

describe('with a screen reader', () => {
  it('says which zikr comes next, by its number, and jumps there without a slide', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    await render(<AzkarReader />);
    await finishFirst();
    expect(announce).not.toHaveBeenCalled();
    await wait(DONE_PAUSE);
    expect(announce.mock.calls).toEqual([['Done. Next: zikr 2 of 4.']]);
    expect(scrollToIndex).toHaveBeenLastCalledWith(
      expect.objectContaining({ index: 1, animated: false }),
    );
  });

  it('says it once, when the list could move', async () => {
    // Nothing is measured in a test, so the real method reports a failure each time.
    scrollToIndex.mockRestore();
    await render(<AzkarReader />);
    await finishFirst();
    await wait(DONE_PAUSE * 3);
    expect(announce).not.toHaveBeenCalled();
    jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => {});
    await wait(DONE_PAUSE * 3);
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('gives every card a heading with its number', async () => {
    await render(<AzkarReader />);
    const headings = screen.getAllByRole('header').map((node) => node.props.accessibilityLabel);
    expect(headings).toEqual(IDS.map((_, i) => `Zikr ${i + 1} of 4`));
  });
});

it('gives the navigator the same options at every count', async () => {
  await render(<AzkarReader />);
  await finishFirst();
  const given = new Set(mockOptions.mock.calls.map(([options]) => options));
  expect(given.size).toBe(1);
});

it('keeps the screen on while azkar are read, from one touch or count to the next', async () => {
  await render(<AzkarReader />);
  expect(mockAwake.size).toBe(1);
  await wait(AWAKE_MS);
  expect(mockAwake.size).toBe(0);
  await act(async () => area().props.onTouchStart());
  expect(mockAwake.size).toBe(1);
  await wait(AWAKE_MS);
  // As a screen reader presses it, without a touch.
  await fireEvent.press(counterOf(1));
  expect(mockAwake.size).toBe(1);
  await screen.unmount();
  expect(mockAwake.size).toBe(0);
});
