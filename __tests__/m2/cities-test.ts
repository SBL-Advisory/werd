/**
 * @jest-environment node
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  cityName,
  countryName,
  findCity,
  nearestCity,
  searchCities,
} from '@/features/location/cities';
import {
  locationAtPosition,
  locationOfCity,
  placeLabel,
  usableTimeZone,
} from '@/features/location/place';
import { searchKey } from '@/features/location/search-key';
import { isValidTimeZone } from '@/features/prayer/domain/zoned-date';

import {
  addAlternate,
  buildCities,
  parseCities,
  pickName,
  type Alternates,
} from '../../scripts/cities/lib';

const MECCA = 104515;

describe('search keys', () => {
  it('fold accents, case and Arabic letter forms', () => {
    expect(searchKey('Zürich')).toBe('zurich');
    expect(searchKey('  São   Paulo ')).toBe('sao paulo');
    expect(searchKey('أبو ظبي')).toBe('ابو ظبي');
    expect(searchKey('إسطنبول')).toBe(searchKey('اسطنبول'));
    expect(searchKey('مكّة')).toBe('مكه');
    expect(searchKey('الدوحـــة')).toBe('الدوحه');
  });
});

describe('the bundled city list', () => {
  const data = JSON.parse(
    readFileSync(join(__dirname, '../../src/features/location/data/cities.json'), 'utf8'),
  ) as { source: string; zones: string[]; cities: unknown[][] };

  it('credits GeoNames and uses only valid time zones', () => {
    expect(data.source).toContain('GeoNames');
    expect(data.source).toContain('CC BY 4.0');
    expect(data.cities.length).toBeGreaterThan(30000);
    expect(data.zones.filter((zone) => !isValidTimeZone(zone))).toEqual([]);
  });

  it('finds a city by its English name, another spelling or its Arabic name', () => {
    expect(searchCities('mecca')[0]?.id).toBe(MECCA);
    expect(searchCities('Makkah')[0]?.id).toBe(MECCA);
    expect(searchCities('مكة')[0]?.id).toBe(MECCA);
    expect(searchCities('cairo')[0]?.nameEn).toBe('Cairo');
  });

  it('lists names that start with the query before names that contain it', () => {
    const results = searchCities('york');
    const first = results[0];
    expect(first && searchKey(first.nameEn).startsWith('york')).toBe(true);
    expect(results.some((c) => c.nameEn === 'New York')).toBe(true);
  });

  it('returns nothing for an empty query and respects the limit', () => {
    expect(searchCities('   ')).toEqual([]);
    expect(searchCities('a', 5)).toHaveLength(5);
  });

  it('names places in the interface language', () => {
    const mecca = findCity(MECCA);
    expect(mecca && cityName(mecca, 'en')).toBe('Mecca');
    expect(mecca && cityName(mecca, 'ar')).toBe('مكة المكرمة');
    expect(countryName('SA', 'en')).toBe('Saudi Arabia');
    expect(mecca?.timeZone).toBe('Asia/Riyadh');
  });

  it('finds the nearest city to a position', () => {
    expect(nearestCity(21.42, 39.83)?.city.id).toBe(MECCA);
  });
});

describe('places', () => {
  const now = new Date('2026-12-12T12:00:00Z');

  it('take the zone and both names of a city chosen by hand', () => {
    const mecca = findCity(MECCA);
    if (!mecca) throw new Error('Mecca missing');
    const location = locationOfCity(mecca, 'America/New_York');
    expect(location).toMatchObject({
      cityId: MECCA,
      countryCode: 'SA',
      timeZone: 'Asia/Riyadh',
      source: 'manual',
    });
    expect(placeLabel(location, 'en')).toBe('Mecca, Saudi Arabia');
    expect(placeLabel(location, 'ar')).toBe(`${cityName(mecca, 'ar')}، ${countryName('SA', 'ar')}`);
  });

  it("take the nearest city's name and zone for a device position when the clocks agree", () => {
    for (const phone of ['Asia/Riyadh', 'Asia/Baghdad', 'UTC']) {
      expect(locationAtPosition(21.42, 39.83, phone, now)).toMatchObject({
        cityId: MECCA,
        countryCode: 'SA',
        timeZone: 'Asia/Riyadh',
      });
    }
  });

  it('keep the phone zone and coordinates when the nearest city is across a zone border', () => {
    // Fort Kent, Maine: the nearest large city is Edmundston, Canada, an hour ahead.
    expect(locationAtPosition(47.25, -68.59, 'America/New_York', now)).toEqual({
      latitude: 47.25,
      longitude: -68.59,
      cityId: null,
      countryCode: null,
      displayName: '47.250° N, 68.590° W',
      displayNameAr: '47.250° ش، 68.590° غ',
      timeZone: 'America/New_York',
      source: 'device',
    });
    // Valencia de Alcantara, Spain: the nearest is Portalegre, Portugal.
    expect(locationAtPosition(39.41, -7.24, 'Europe/Madrid', now)).toMatchObject({
      cityId: null,
      timeZone: 'Europe/Madrid',
    });
  });

  it('fall back to the phone zone when a city zone is unknown to the phone', () => {
    expect(usableTimeZone('Asia/Riyadh', 'UTC')).toBe('Asia/Riyadh');
    expect(usableTimeZone('Nowhere/Unknown', 'Asia/Tokyo')).toBe('Asia/Tokyo');
  });
});

describe('building the city list', () => {
  const row = (
    id: number,
    name: string,
    feature: string,
    population: number,
    zone = 'Asia/Riyadh',
  ) =>
    [
      id,
      name,
      name,
      '',
      '21.4',
      '39.8',
      'P',
      feature,
      'SA',
      '',
      '',
      '',
      '',
      '',
      population,
      '',
      '',
      zone,
      '2026-01-01',
    ].join('\t');

  it('keeps living places with a time zone, largest first', () => {
    const places = parseCities(
      [
        row(1, 'Small', 'PPL', 20000),
        row(2, 'Big', 'PPLA', 90000),
        row(3, 'Old', 'PPLH', 50000),
        row(4, 'District', 'PPLX', 50000),
        row(5, 'Nowhere', 'PPL', 50000, ''),
      ].join('\n'),
    );
    const data = buildCities(places, new Map(), 'test');
    expect(data.cities.map((c) => c[1])).toEqual(['Big', 'Small']);
    expect(data.countries.SA).toEqual(['Saudi Arabia', expect.any(String)]);
  });

  it('prefers the preferred name, then the short one, and skips historic names', () => {
    expect(
      pickName([
        { name: 'A', preferred: false, short: false },
        { name: 'B', preferred: false, short: true },
        { name: 'C', preferred: true, short: false },
      ]),
    ).toBe('C');
    const alternates: Alternates = new Map();
    const ids = new Set([7]);
    addAlternate(alternates, ['1', '7', 'ar', 'قديم', '1', '', '', '1', '', ''].join('\t'), ids);
    addAlternate(alternates, ['2', '7', 'ar', 'جديد', '', '', '', '', '', ''].join('\t'), ids);
    addAlternate(alternates, ['3', '7', 'fr', 'Nouveau', '1', '', '', '', '', ''].join('\t'), ids);
    addAlternate(alternates, ['4', '8', 'ar', 'آخر', '1', '', '', '', '', ''].join('\t'), ids);
    expect(alternates.get(7)?.ar.map((c) => c.name)).toEqual(['جديد']);
    expect(alternates.get(7)?.en).toEqual([]);
    expect(alternates.has(8)).toBe(false);
  });
});
