import { act, render } from '@testing-library/react-native';
import { Appearance } from 'react-native';

import { useSettings } from '@/state/settings-store';
import type { ThemePreference } from '@/theme/theme';
import { ThemeProvider } from '@/theme/theme-provider';

// What the library calls on the phone. The package does not export it.
import bar from '../../node_modules/expo-navigation-bar/build/ExpoNavigationBar';

let setColorScheme: jest.SpyInstance;
let setStyle: jest.SpyInstance;

beforeEach(() => {
  setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
  setStyle = jest.spyOn(bar, 'setStyle').mockResolvedValue();
});

afterEach(() => jest.restoreAllMocks());

const open = () => render(<ThemeProvider />);
const choose = (theme: ThemePreference) => act(async () => useSettings.setState({ theme }));
const buttons = () => setStyle.mock.calls.at(-1)?.[0];

it('leaves the phone alone while the app follows it', async () => {
  await choose('system');
  await open();
  expect(setColorScheme).not.toHaveBeenCalled();
});

it.each([
  ['dark', 'light'],
  ['light', 'dark'],
] as const)(
  'has the phone draw in %s from the start when that is chosen',
  async (theme, colour) => {
    await choose(theme);
    await open();
    expect(setColorScheme.mock.calls).toEqual([[theme]]);
    expect(buttons()).toBe(colour);
  },
);

it('goes with a change, and back to following the phone', async () => {
  await choose('light');
  await open();
  await choose('dark');
  expect(buttons()).toBe('light');
  await choose('system');
  // Jest's phone is in light mode.
  expect(buttons()).toBe('dark');
  expect(setColorScheme.mock.calls).toEqual([['light'], ['dark'], ['auto']]);
});

// Android can close the window and open a new one in the phone's mode while JavaScript runs on.
it('sets the same theme again when the app is opened in a new window', async () => {
  await choose('dark');
  const first = await open();
  await first.unmount();
  // The library takes back its own style a moment after.
  await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
  setColorScheme.mockClear();
  setStyle.mockClear();
  await open();
  expect(setColorScheme.mock.calls).toEqual([['dark']]);
  expect(buttons()).toBe('light');
});
