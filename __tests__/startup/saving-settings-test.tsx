import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import PrayerSettings from '@/app/prayer-settings';
import { migrate } from '@/db/migrations';
import { loadAppSettings, loadCalculation } from '@/db/settings-repository';
import type { Database } from '@/db/types';
import { MethodOfferCard } from '@/features/prayer/components/method-offer-card';
import { MAX_ADJUSTMENT_MINUTES } from '@/features/prayer/domain/prayer-calculation';
import { readyI18n } from '@/i18n';
import { en } from '@/i18n/en';
import { attachDatabase, useSettings } from '@/state/settings-store';
import { DEFAULT_SETTINGS, type CalculationSettings } from '@/state/settings-types';

import { memoryDatabase } from '../helpers/node-sqlite';

const northAmerica: CalculationSettings = {
  methodId: 'NorthAmerica',
  asrMethod: 'hanafi',
  highLatitudeRule: 'recommended',
  adjustmentsMinutes: {},
};

const inCairo = {
  latitude: 30.06,
  longitude: 31.25,
  cityId: null,
  countryCode: 'EG',
  displayName: 'Cairo, Egypt',
  displayNameAr: null,
  timeZone: 'Africa/Cairo',
  source: 'manual' as const,
};

// Loading the screens takes long on a busy machine.
jest.setTimeout(60_000);

let db: Database;
const press = (name: string, role: 'button' | 'radio' = 'button') =>
  fireEvent.press(screen.getByRole(role, { name }));
const failSaves = () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  db.runAsync = async () => {
    throw new Error('disk full');
  };
};

beforeEach(async () => {
  await readyI18n('en');
  db = memoryDatabase();
  await migrate(db);
  attachDatabase(db);
  useSettings.setState({
    ...DEFAULT_SETTINGS,
    language: 'en',
    location: inCairo,
    calculation: northAmerica,
  });
});

afterEach(() => jest.restoreAllMocks());

describe('the prayer settings', () => {
  const increaseFajr = en.prayerSettings.increase.replace('{{name}}', en.prayers.fajr);

  it('count every tap on a stepper, and stop at the limit', async () => {
    await render(<PrayerSettings />);
    for (let tap = 0; tap < 5; tap++) await press(increaseFajr);
    expect((await loadCalculation(db))?.adjustmentsMinutes).toEqual({ fajr: 5 });
    const nearLimit = { fajr: MAX_ADJUSTMENT_MINUTES - 1 };
    await act(async () =>
      useSettings.setState({ calculation: { ...northAmerica, adjustmentsMinutes: nearLimit } }),
    );
    for (let tap = 0; tap < 3; tap++) await press(increaseFajr);
    expect((await loadCalculation(db))?.adjustmentsMinutes).toEqual({
      fajr: MAX_ADJUSTMENT_MINUTES,
    });
  });

  it('say so when a change cannot be saved, and keep the old value', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await render(<PrayerSettings />);
    failSaves();
    await press(increaseFajr);
    expect(alert).toHaveBeenCalledTimes(1);
    expect(useSettings.getState().calculation).toEqual(northAmerica);
  });
});

describe('the question about the method', () => {
  it('changes only the method when the user agrees', async () => {
    await render(<MethodOfferCard />);
    expect(screen.getByText(new RegExp(en.methods.Egyptian))).toBeTruthy();
    expect(useSettings.getState().calculation).toEqual(northAmerica);
    await press(en.methodOffer.change);
    expect(await loadCalculation(db)).toEqual({ ...northAmerica, methodId: 'Egyptian' });
    expect(screen.toJSON()).toBeNull();
  });

  it('remembers that the user keeps the method, and asks again only in another country', async () => {
    await render(<MethodOfferCard />);
    await press(en.methodOffer.keep);
    expect(screen.toJSON()).toBeNull();
    expect(useSettings.getState().calculation).toEqual(northAmerica);
    expect((await loadAppSettings(db)).keptMethods).toEqual(['EG:NorthAmerica']);
    await act(async () =>
      useSettings.setState({
        location: { ...inCairo, countryCode: 'SA', timeZone: 'Asia/Riyadh' },
      }),
    );
    expect(screen.getByText(new RegExp(en.methods.UmmAlQura))).toBeTruthy();
  });

  // The test phone's region is the United States, whose method is North America.
  it('does not claim a suggestion for a country without a method of its own', async () => {
    useSettings.setState({
      location: { ...inCairo, countryCode: 'GB', displayName: 'London, United Kingdom' },
    });
    await render(<MethodOfferCard />);
    expect(screen.getByText(/no method specific to that country/)).toBeTruthy();
    expect(screen.queryByText(/suggested for London/)).toBeNull();
    await press(
      en.methodOffer.changeGeneral.replace('{{suggested}}', en.methods.MuslimWorldLeague),
    );
    expect((await loadCalculation(db))?.methodId).toBe('MuslimWorldLeague');
    expect(screen.toJSON()).toBeNull();
  });

  it('is not asked about a method chosen in a country without its own', async () => {
    useSettings.setState({
      location: { ...inCairo, countryCode: 'BD' },
      calculation: { ...northAmerica, methodId: 'Karachi' },
    });
    await render(<MethodOfferCard />);
    expect(screen.toJSON()).toBeNull();
  });

  it('mentions minutes adjusted by hand', async () => {
    await render(<MethodOfferCard />);
    expect(screen.queryByText(en.methodOffer.adjusted)).toBeNull();
    await act(async () =>
      useSettings.setState({ calculation: { ...northAmerica, adjustmentsMinutes: { fajr: -20 } } }),
    );
    expect(screen.getByText(en.methodOffer.adjusted)).toBeTruthy();
  });

  it('is not asked after the method is picked by hand in the settings', async () => {
    await render(<PrayerSettings />);
    await press(en.methods.Karachi, 'radio');
    await screen.unmount();
    await render(<MethodOfferCard />);
    expect(screen.toJSON()).toBeNull();
  });

  it('stays when the answer cannot be saved', async () => {
    await render(<MethodOfferCard />);
    failSaves();
    await press(en.methodOffer.keep);
    expect(screen.getByText(en.common.saveFailed)).toBeTruthy();
    expect(screen.getByText(en.methodOffer.title)).toBeTruthy();
  });
});
