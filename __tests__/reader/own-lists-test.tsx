import { act, fireEvent, render, screen } from '@testing-library/react-native';
import {
  AccessibilityInfo,
  Alert,
  ScrollView,
  type AlertButton,
  type ScrollViewInstance,
} from 'react-native';

import AzkarReader from '@/app/azkar/[list]';
import MyWerdScreen from '@/app/my-werd';
import type { Database } from '@/db/types';
import { attachAzkarDatabase, useAzkar } from '@/features/azkar/azkar-store';
import { en } from '@/i18n/en';
import { readyI18n } from '@/i18n';
import { useSettings } from '@/state/settings-store';
import { space } from '@/theme/theme';

import { fixtureBundle, zikr } from '../helpers/azkar-fixture';

const mockBundle = {
  ...fixtureBundle(),
  items: ['dorar-1', 'dorar-2', 'dorar-3', 'dorar-4'].map((id) => zikr(id)),
  collections: [{ id: 'sleep' as const, itemIds: ['dorar-1', 'dorar-2'] }],
};

jest.setTimeout(30_000);
const mockPush = jest.fn();
let mockList = 'my-werd';
jest.mock('@/features/azkar/content', () => ({ azkarBundle: () => mockBundle }));
jest.mock('@/db/azkar-repository', () => ({
  saveMyWerd: async () => {},
  setFavorite: async () => {},
}));
jest.mock('@/features/location/device-location', () => ({ deviceTimeZone: () => 'UTC' }));
jest.mock('expo-router', () => ({
  router: { push: (to: unknown) => mockPush(to) },
  Stack: { Screen: () => null },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({ list: mockList }),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

let alert: jest.SpyInstance;
let announce: jest.SpyInstance;
const press = (name: string | RegExp, place = 0) =>
  fireEvent.press(screen.getAllByRole('button', { name })[place]!);
/** Answers the question asked last. */
const answer = (text: string) =>
  act(async () => {
    const buttons = alert.mock.lastCall![2] as AlertButton[];
    buttons.find((b) => b.text === text)!.onPress?.();
  });
const myWerd = () => useAzkar.getState().myWerd;
const FOUR = ['dorar-1', 'dorar-2', 'dorar-3', 'dorar-4'];

beforeEach(async () => {
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  announce.mockClear();
  mockPush.mockReset();
  await readyI18n('en');
  useSettings.setState({ language: 'en' });
  attachAzkarDatabase({} as Database);
  useAzkar.setState({ loaded: true, progress: {}, favorites: FOUR, myWerd: FOUR });
});
afterEach(() => jest.restoreAllMocks());

describe('in the reader', () => {
  it('asks before a zikr leaves My Werd, and leaves the rest in place', async () => {
    mockList = 'my-werd';
    await render(<AzkarReader />);
    await press(en.azkar.removeFromWerd, 1);
    expect(alert.mock.lastCall![1]).toBe(en.azkar.removeWerdConfirm);
    expect(myWerd()).toEqual(FOUR);
    await answer(en.azkar.cancel);
    expect(myWerd()).toEqual(FOUR);
    await press(en.azkar.removeFromWerd, 1);
    await answer(en.azkar.remove);
    expect(myWerd()).toEqual(['dorar-1', 'dorar-3', 'dorar-4']);
  });

  it('asks before a zikr leaves the favorites', async () => {
    mockList = 'favorites';
    await render(<AzkarReader />);
    await press(en.azkar.unfavorite, 1);
    expect(alert.mock.lastCall![1]).toBe(en.azkar.unfavoriteConfirm);
    expect(useAzkar.getState().favorites).toEqual(FOUR);
    await answer(en.azkar.remove);
    expect(useAzkar.getState().favorites).toEqual(['dorar-1', 'dorar-3', 'dorar-4']);
  });

  it('asks nothing in another list, where the zikr stays on the screen', async () => {
    mockList = 'sleep';
    await render(<AzkarReader />);
    await press(en.azkar.removeFromWerd);
    await press(en.azkar.unfavorite);
    expect(alert).not.toHaveBeenCalled();
    expect(myWerd()).not.toContain('dorar-1');
    expect(useAzkar.getState().favorites).not.toContain('dorar-1');
  });

  it.each(['my-werd', 'favorites'])('leads from an empty %s to the library', async (list) => {
    mockList = list;
    useAzkar.setState({ favorites: [], myWerd: [] });
    await render(<AzkarReader />);
    // Nothing that has no use without azkar.
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByText(/of 0/)).toBeNull();
    await press(en.azkar.openLibrary);
    expect(mockPush).toHaveBeenCalledWith('/library');
  });

  it('leads nowhere from another empty list', async () => {
    mockList = 'waking';
    await render(<AzkarReader />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});

describe('the My Werd editor', () => {
  const choose = (number: number) => press(new RegExp(`Wording of dorar-${number}`));

  it('moves the chosen zikr on with each press in the same place', async () => {
    await render(<MyWerdScreen />);
    await choose(4);
    await press(/^Move up/);
    await press(/^Move up/);
    expect(myWerd()).toEqual(['dorar-1', 'dorar-4', 'dorar-2', 'dorar-3']);
    await press(/^Move down/);
    expect(myWerd()).toEqual(['dorar-1', 'dorar-2', 'dorar-4', 'dorar-3']);
  });

  it('says which zikr the buttons act on, and where it went', async () => {
    await render(<MyWerdScreen />);
    const names = () =>
      screen
        .getAllByRole('button')
        .slice(-3)
        .map((node) => node.props.accessibilityLabel);
    expect(names()).toEqual([en.azkar.moveUp, en.azkar.moveDown, en.azkar.remove]);
    await choose(3);
    expect(names()).toEqual([
      'Move up, Zikr 3 of 4',
      'Move down, Zikr 3 of 4',
      'Remove, Zikr 3 of 4',
    ]);
    await press(/^Move up/);
    expect(announce).toHaveBeenCalledWith('Moved. It is now zikr 2 of 4.');
    expect(names()[2]).toBe('Remove, Zikr 2 of 4');
  });

  it('has nothing to move until a zikr is chosen, nor past the ends', async () => {
    await render(<MyWerdScreen />);
    const enabled = () =>
      screen.getAllByRole('button', { disabled: false }).map((n) => n.props.accessibilityLabel);
    expect(enabled().filter(Boolean)).toEqual([]);
    await choose(1);
    expect(enabled().filter(Boolean)).toEqual(['Move down, Zikr 1 of 4', 'Remove, Zikr 1 of 4']);
    await choose(4);
    expect(enabled().filter(Boolean)).toEqual(['Move up, Zikr 4 of 4', 'Remove, Zikr 4 of 4']);
  });

  it('keeps the chosen zikr on the screen while it moves, and no other', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype as ScrollViewInstance, 'scrollTo');
    scrollTo.mockClear();
    await render(<MyWerdScreen />);
    const layOut = (node: Parameters<typeof fireEvent>[0], y: number, height: number) =>
      fireEvent(node, 'layout', { nativeEvent: { layout: { x: 0, y, width: 360, height } } });
    const row = (number: number) =>
      screen.getByRole('button', { name: new RegExp(`Wording of dorar-${number}`) });
    await layOut(screen.container.queryAll((n) => n.type === 'RCTScrollView')[0]!, 0, 500);
    await choose(1);
    // Below what is seen, then in the middle of it, then above it.
    await layOut(row(1), 450, 100);
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 450 + 100 + space.lg - 500 });
    await layOut(row(1), 200, 100);
    await layOut(row(2), 700, 100);
    expect(scrollTo).toHaveBeenCalledTimes(1);
    await fireEvent.scroll(screen.container.queryAll((n) => n.type === 'RCTScrollView')[0]!, {
      nativeEvent: { contentOffset: { x: 0, y: 300 } },
    });
    await layOut(row(1), 100, 100);
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 100 - space.lg });
  });

  it('asks before removing, and chooses no other zikr after it', async () => {
    await render(<MyWerdScreen />);
    await choose(2);
    await press(/^Remove/);
    expect(alert.mock.lastCall![1]).toBe('Remove zikr 2 from My Werd?');
    expect(myWerd()).toEqual(FOUR);
    await answer(en.azkar.remove);
    expect(myWerd()).toEqual(['dorar-1', 'dorar-3', 'dorar-4']);
    expect(screen.queryAllByRole('button', { selected: true })).toHaveLength(0);
    expect(announce).toHaveBeenLastCalledWith('Zikr 2 was removed from My Werd.');
  });

  it('moves and removes from the row itself with a screen reader', async () => {
    await render(<MyWerdScreen />);
    const row = (number: number) =>
      screen.getByRole('button', { name: new RegExp(`Wording of dorar-${number}`) });
    const offered = (number: number) =>
      row(number).props.accessibilityActions.map((a: { label: string }) => a.label);
    const act = (number: number, actionName: string) =>
      fireEvent(row(number), 'accessibilityAction', { nativeEvent: { actionName } });
    expect(offered(1)).toEqual([en.azkar.moveDown, en.azkar.remove]);
    expect(offered(2)).toEqual([en.azkar.moveUp, en.azkar.moveDown, en.azkar.remove]);
    expect(offered(4)).toEqual([en.azkar.moveUp, en.azkar.remove]);
    await act(3, 'moveUp');
    expect(myWerd()).toEqual(['dorar-1', 'dorar-3', 'dorar-2', 'dorar-4']);
    expect(announce).toHaveBeenLastCalledWith('Moved. It is now zikr 2 of 4.');
    await act(1, 'moveDown');
    expect(myWerd()).toEqual(['dorar-3', 'dorar-1', 'dorar-2', 'dorar-4']);
    await act(2, 'remove');
    expect(alert.mock.lastCall![1]).toBe('Remove zikr 3 from My Werd?');
    await answer(en.azkar.remove);
    expect(myWerd()).toEqual(['dorar-3', 'dorar-1', 'dorar-4']);
    expect(announce).toHaveBeenLastCalledWith('Zikr 3 was removed from My Werd.');
  });

  it('leads to the library when it is empty', async () => {
    useAzkar.setState({ myWerd: [] });
    await render(<MyWerdScreen />);
    await press(en.azkar.openLibrary);
    expect(mockPush).toHaveBeenCalledWith('/library');
  });
});
