import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { I18nManager, StyleSheet } from 'react-native';

import PrayerScreen from '@/app/(tabs)/prayer';
import { CalendarLink } from '@/features/calendar/components/calendar-link';
import { readyI18n } from '@/i18n';
import { en } from '@/i18n/en';
import { useSettings } from '@/state/settings-store';
import { DEFAULT_SETTINGS } from '@/state/settings-types';
import { touchTarget } from '@/theme/theme';

jest.mock('expo-notifications', () => jest.requireActual('../helpers/fake-notifications'));
jest.mock('@/features/notifications/platform', () => {
  return jest.requireActual('../helpers/quiet-platform').platformMock;
});
jest.mock('@/features/notifications/sync', () => {
  return jest.requireActual('../helpers/quiet-platform').syncMock;
});
jest.mock('expo-router', () => {
  const mockRouter = { push: jest.fn() };
  return { router: mockRouter, useRouter: () => mockRouter, useIsFocused: () => true };
});
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual<typeof import('react-native')>('react-native').View,
}));

// Loading the screens takes long on a busy machine.
jest.setTimeout(60_000);

beforeEach(async () => {
  await readyI18n('en');
  useSettings.setState({ ...DEFAULT_SETTINGS, language: 'en' });
});

afterEach(() => jest.restoreAllMocks());

const link = () => screen.getByRole('link', { name: /March 8, 2026/ });

it.each([
  ['English', false],
  ['Arabic', true],
])('has an arrow to the calendar, in the reading direction of %s', async (_, isRTL) => {
  jest.replaceProperty(I18nManager, 'isRTL', isRTL);
  await render(<CalendarLink date={{ year: 2026, month: 3, day: 8 }} />);
  expect(screen.getByText(/Sunday, March 8, 2026, Ramadan 19, 1447/)).toBeTruthy();
  const drawn = JSON.stringify(screen.toJSON());
  expect(drawn).toContain('RNSVGPath');
  expect(drawn.includes('"scaleX":-1')).toBe(isRTL);
  await fireEvent.press(link());
  expect(router.push).toHaveBeenLastCalledWith('/calendar');
});

it('leads to the place from a link that is wide enough to press', async () => {
  useSettings.setState({
    location: {
      latitude: 24.69,
      longitude: 46.72,
      cityId: null,
      countryCode: 'SA',
      displayName: 'Riyadh',
      displayNameAr: null,
      timeZone: 'Asia/Riyadh',
      source: 'manual',
    },
  });
  await render(<PrayerScreen />);
  const change = screen.getByRole('link', { name: new RegExp(`^${en.prayer.change}`) });
  const { minWidth, minHeight } = StyleSheet.flatten(change.props.style);
  expect([minWidth, minHeight]).toEqual([touchTarget, touchTarget]);
});
