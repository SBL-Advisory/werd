import { render, screen } from '@testing-library/react-native';

import PrayerSettings from '@/app/prayer-settings';
import { hijriSupported } from '@/features/calendar/domain/month';
import { defaultCalculation } from '@/features/prayer/domain/default-calculation';
import { readyI18n } from '@/i18n';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';
import { useSettings } from '@/state/settings-store';

jest.mock('@/features/calendar/domain/month', () => ({
  ...jest.requireActual<object>('@/features/calendar/domain/month'),
  hijriSupported: jest.fn(() => true),
}));

describe.each([
  ['ar', ar],
  ['en', en],
] as const)('the note on Isha in Ramadan, in %s', (language, strings) => {
  const note = strings.prayerSettings.ramadanIsha;

  it.each([
    ['UmmAlQura', 1],
    ['Qatar', 0],
  ] as const)('with %s is shown %i times', async (methodId, shown) => {
    useSettings.setState({ language, calculation: { ...defaultCalculation('SA'), methodId } });
    await readyI18n(language);
    await render(<PrayerSettings />);
    expect(screen.queryAllByText(note, { exact: false })).toHaveLength(shown);
  });

  it('is left out on a phone without the Umm al-Qura calendar, where Isha stays as it is', async () => {
    jest.mocked(hijriSupported).mockReturnValue(false);
    useSettings.setState({
      language,
      calculation: { ...defaultCalculation('SA'), methodId: 'UmmAlQura' },
    });
    await readyI18n(language);
    await render(<PrayerSettings />);
    expect(screen.queryAllByText(note, { exact: false })).toHaveLength(0);
    jest.mocked(hijriSupported).mockReturnValue(true);
  });
});

it('is headed by the name of the row in Settings that opens it', async () => {
  useSettings.setState({ language: 'en', calculation: defaultCalculation('SA') });
  await readyI18n('en');
  await render(<PrayerSettings />);
  expect(screen.getByText(en.prayer.asr)).toBeTruthy();
});
