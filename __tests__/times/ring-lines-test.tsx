import { render, screen } from '@testing-library/react-native';

import { DayRing } from '@/features/prayer/components/day-ring';
import { defaultCalculation } from '@/features/prayer/domain/default-calculation';
import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';
import { prayerDay } from '@/features/prayer/domain/schedule';
import { readyI18n } from '@/i18n';
import type { UserLocation } from '@/state/settings-types';

jest.mock('expo-router', () => ({ useIsFocused: () => true }));

beforeEach(() => readyI18n('en'));

const lines = () => JSON.stringify(screen.toJSON()).match(/"type":"RNSVGLine"/g)?.length ?? 0;

it.each([
  ['Tromso', 69.65, 18.96, 'NO', 'Europe/Oslo', true],
  ['Riyadh', 24.69, 46.72, 'SA', 'Asia/Riyadh', false],
] as const)('draws lines to far labels only, in %s', async (_, lat, lon, country, zone, drawn) => {
  const now = new Date('2026-01-15T14:00:00Z');
  const place: UserLocation = {
    latitude: lat,
    longitude: lon,
    cityId: null,
    countryCode: country,
    displayName: 'Place',
    displayNameAr: null,
    timeZone: zone,
    source: 'manual',
  };
  const day = prayerDay(adhanProvider, place, defaultCalculation(country), now);
  await render(<DayRing day={day} now={now} timeZone={zone} />);
  expect(lines() > 0).toBe(drawn);
});
