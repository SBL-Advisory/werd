/**
 * @jest-environment node
 */
import { migrate } from '@/db/migrations';
import {
  loadAppSettings,
  loadCalculation,
  loadLocation,
  saveAppSetting,
  saveCalculation,
  saveLocation,
} from '@/db/settings-repository';
import { keepMethod, methodToOffer } from '@/features/prayer/domain/method-offer';
import type { CalculationSettings, UserLocation } from '@/state/settings-types';

import { memoryDatabase } from '../helpers/node-sqlite';

const cairo: UserLocation = {
  latitude: 30.06,
  longitude: 31.25,
  cityId: null,
  countryCode: 'EG',
  displayName: 'Somewhere',
  displayNameAr: null,
  timeZone: 'Africa/Cairo',
  source: 'manual',
};

const calculation: CalculationSettings = {
  methodId: 'Karachi',
  asrMethod: 'hanafi',
  highLatitudeRule: 'TwilightAngle',
  adjustmentsMinutes: { fajr: 2 },
};

async function database() {
  const db = memoryDatabase();
  await migrate(db);
  return db;
}

let warn: jest.SpyInstance;
beforeEach(() => {
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('a stored value this version does not know', () => {
  it('gives way to the default for the theme and the language, and is logged', async () => {
    const db = await database();
    await saveAppSetting(db, 'languageConfirmed', true);
    await saveAppSetting(db, 'theme', 'sepia' as never);
    await saveAppSetting(db, 'language', 'xx' as never);
    const settings = await loadAppSettings(db);
    expect(settings.theme).toBe('system');
    expect(settings.language).toBe('ar');
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('gives way to the method suggested for the country, keeping the other settings', async () => {
    const db = await database();
    await saveLocation(db, cairo);
    await saveCalculation(db, { ...calculation, methodId: 'Gone' as never });
    expect(await loadCalculation(db)).toEqual({ ...calculation, methodId: 'Egyptian' });
  });

  it('gives way to the recommended high latitude rule', async () => {
    const db = await database();
    await saveCalculation(db, { ...calculation, highLatitudeRule: 'Gone' as never });
    expect((await loadCalculation(db))?.highLatitudeRule).toBe('recommended');
  });

  it.each([null, [], 'text', { fajr: '2', noon: 3 }])(
    'leaves out adjustments that are not minutes: %j',
    async (stored) => {
      const db = await database();
      await saveCalculation(db, { ...calculation, adjustmentsMinutes: stored as never });
      expect((await loadCalculation(db))?.adjustmentsMinutes).toEqual({});
    },
  );

  it("gives way to the phone's time zone", async () => {
    const db = await database();
    await saveLocation(db, { ...cairo, timeZone: 'Nowhere/Unknown' });
    expect((await loadLocation(db))?.timeZone).toBe('America/New_York');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls.flat().join()).toContain('time zone');
    expect(warn.mock.calls.flat().join()).not.toContain('Nowhere');
  });

  it('is named in the log when its JSON is broken, but not shown', async () => {
    const db = await database();
    await db.runAsync("INSERT INTO app_settings (key, value) VALUES ('widgetDate', '{broken')");
    await saveCalculation(db, calculation);
    await db.runAsync("UPDATE prayer_calculation_settings SET adjustments_json = '{broken'");
    expect((await loadAppSettings(db)).widgetDate).toBe('both');
    expect((await loadCalculation(db))?.adjustmentsMinutes).toEqual({});
    const logged = warn.mock.calls.flat().join();
    expect(logged).toContain('widgetDate');
    expect(logged).toContain('time adjustments');
    expect(logged).not.toContain('broken');
  });
});

it('keeps every value it knows', async () => {
  const db = await database();
  await saveLocation(db, cairo);
  await saveCalculation(db, calculation);
  await saveAppSetting(db, 'theme', 'dark');
  await saveAppSetting(db, 'keptMethods', ['EG:Karachi']);
  expect(await loadLocation(db)).toEqual(cairo);
  expect(await loadCalculation(db)).toEqual(calculation);
  expect(await loadAppSettings(db)).toMatchObject({ theme: 'dark', keptMethods: ['EG:Karachi'] });
  expect(warn).not.toHaveBeenCalled();
});

describe('the method to offer', () => {
  it("is the country's own whenever another is saved", () => {
    expect(methodToOffer('NorthAmerica', 'EG', null, [])).toEqual({
      method: 'Egyptian',
      ofCountry: true,
    });
    expect(methodToOffer('Karachi', 'SA', 'NorthAmerica', [])?.method).toBe('UmmAlQura');
    expect(methodToOffer('MuslimWorldLeague', 'EG', null, [])?.method).toBe('Egyptian');
  });

  it('is nothing without a saved method or a known country, or when they agree', () => {
    expect(methodToOffer(undefined, 'EG', null, [])).toBeNull();
    expect(methodToOffer('NorthAmerica', null, 'NorthAmerica', [])).toBeNull();
    expect(methodToOffer('Egyptian', 'EG', 'Egyptian', [])).toBeNull();
  });

  it.each([
    ['Karachi', 'BD'],
    ['Singapore', 'MY'],
    ['UmmAlQura', 'BH'],
    ['MoonsightingCommittee', 'GB'],
  ] as const)('is nothing for %s in %s, which has no method of its own', (saved, country) => {
    expect(methodToOffer(saved, country, null, [])).toBeNull();
    expect(methodToOffer(saved, country, 'NorthAmerica', [])).toBeNull();
  });

  it("is the general one there when the saved method is the guess from the phone's region", () => {
    expect(methodToOffer('NorthAmerica', 'GB', 'NorthAmerica', [])).toEqual({
      method: 'MuslimWorldLeague',
      ofCountry: false,
    });
    expect(methodToOffer('MuslimWorldLeague', 'GB', null, [])).toBeNull();
    const kept = keepMethod([], 'GB', 'NorthAmerica');
    expect(methodToOffer('NorthAmerica', 'GB', 'NorthAmerica', kept)).toBeNull();
  });

  it('is asked about once for each country and method', () => {
    const kept = keepMethod([], 'EG', 'NorthAmerica');
    expect(methodToOffer('NorthAmerica', 'EG', null, kept)).toBeNull();
    expect(methodToOffer('NorthAmerica', 'SA', null, kept)?.method).toBe('UmmAlQura');
    expect(methodToOffer('Karachi', 'EG', null, kept)?.method).toBe('Egyptian');
    expect(keepMethod(kept, 'EG', 'NorthAmerica')).toBe(kept);
  });
});
