import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import LocationSearch from '@/app/location-search';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';
import { readyI18n } from '@/i18n';
import { useSettings } from '@/state/settings-store';

const HEADER_HEIGHT = 88;

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('expo-router/react-navigation', () => ({ useHeaderHeight: () => 88 }));

async function type(placeholder: string, text: string) {
  await act(async () => {
    fireEvent.changeText(screen.getByPlaceholderText(placeholder), text);
  });
}

describe.each([
  ['ar', ar],
  ['en', en],
] as const)('the city search, in %s', (language, strings) => {
  const text = strings.location;

  beforeEach(async () => {
    jest.spyOn(Keyboard, 'addListener');
    useSettings.setState({ language });
    await readyI18n(language);
    await render(<LocationSearch />);
  });

  it('says that small places are missing, once something is typed', async () => {
    expect(screen.getByText(text.searchHint)).toBeTruthy();
    expect(screen.queryByText(text.smallPlaces)).toBeNull();

    await type(text.searchPlaceholder, 'zzzz');
    expect(screen.getByText(text.noResults)).toBeTruthy();
    expect(screen.getByText(text.smallPlaces)).toBeTruthy();

    // Whitby in England is too small for the list; only its namesake in Canada is found.
    await type(text.searchPlaceholder, 'Whitby');
    expect(screen.queryByText(text.noResults)).toBeNull();
    expect(screen.getByText(text.smallPlaces)).toBeTruthy();
  });

  it('tells cities of one name apart', async () => {
    await type(text.searchPlaceholder, 'Springfield');
    const illinois = language === 'ar' ? 'إلينوي، الولايات المتحدة' : 'Illinois, United States';
    expect(screen.getByText(illinois)).toBeTruthy();
  });

  it('keeps the results above the keyboard', async () => {
    const shown = jest.mocked(Keyboard.addListener).mock.calls.filter(([e]) => /Show$/.test(e));
    const onKeyboard = shown.at(-1)?.[1];
    if (!onKeyboard) throw new Error('The screen does not listen for the keyboard');
    const root = screen.root;
    if (!root) throw new Error('Nothing rendered');
    // A screen 800 high, under an 88 high header, with a keyboard from 500 down.
    await act(async () => {
      fireEvent(root, 'layout', {
        persist: () => {},
        nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 800 - HEADER_HEIGHT } },
      });
    });
    await act(async () => {
      onKeyboard({
        duration: 0,
        easing: 'keyboard',
        endCoordinates: { screenX: 0, screenY: 500, width: 360, height: 300 },
      });
    });
    expect(screen.root).toHaveStyle({ paddingBottom: 300 });
  });
});
