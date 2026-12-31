import { act, render } from '@testing-library/react-native';
import { Appearance } from 'react-native';

import { useSettings } from '@/state/settings-store';
import { ThemeProvider } from '@/theme/theme-provider';

it('has an iPhone draw its dialogs and keyboard in the chosen theme', async () => {
  const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await act(async () => useSettings.setState({ theme: 'dark' }));
  await render(<ThemeProvider />);
  expect(setColorScheme.mock.calls).toEqual([['dark']]);
  // The navigation bar is Android's: the library warns when it is asked for elsewhere.
  expect(warn).not.toHaveBeenCalled();
});
