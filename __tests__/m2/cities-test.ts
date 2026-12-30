/**
 * @jest-environment node
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  cityArea,
  cityName,
  countryName,
  findCity,
  nearestCity,
  searchCities,
} from '@/features/location/cities';
import {
  coordinatesLabel,
  cityDetails,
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
  checkTables,
  cleanArabicName,
  parseCities,
  parseRegions,
  pickName,
  type Alternates,
} from '../../scripts/cities/lib';
import { SEARCH_NAMES } from '../../scripts/cities/search-names';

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

/** Typed in English, typed in Arabic, country, and the Arabic name the app shows. */
const KNOWN_CITIES = [
  // Capitals of the Arab countries
  ['Cairo', 'القاهرة', 'EG', 'القاهرة'],
  ['Riyadh', 'الرياض', 'SA', 'الرياض'],
  ['Abu Dhabi', 'أبو ظبي', 'AE', 'أبوظبي'],
  ['Kuwait City', 'مدينة الكويت', 'KW', 'مدينة الكويت'],
  ['Doha', 'الدوحة', 'QA', 'الدوحة'],
  ['Manama', 'المنامة', 'BH', 'المنامة'],
  ['Muscat', 'مسقط', 'OM', 'مسقط'],
  ['Sanaa', 'صنعاء', 'YE', 'صنعاء'],
  ['Baghdad', 'بغداد', 'IQ', 'بغداد'],
  ['Damascus', 'دمشق', 'SY', 'دمشق'],
  ['Beirut', 'بيروت', 'LB', 'بيروت'],
  ['Amman', 'عمّان', 'JO', 'عمّان'],
  ['Khartoum', 'الخرطوم', 'SD', 'الخرطوم'],
  ['Tripoli', 'طرابلس', 'LY', 'طرابلس'],
  ['Tunis', 'تونس', 'TN', 'تونس'],
  ['Algiers', 'الجزائر', 'DZ', 'الجزائر'],
  ['Rabat', 'الرباط', 'MA', 'الرباط'],
  ['Nouakchott', 'نواكشوط', 'MR', 'نواكشوط'],
  ['Mogadishu', 'مقديشو', 'SO', 'مقديشو'],
  ['Moroni', 'موروني', 'KM', 'موروني'],
  // Other capitals
  ['London', 'لندن', 'GB', 'لندن'],
  ['Paris', 'باريس', 'FR', 'باريس'],
  ['Berlin', 'برلين', 'DE', 'برلين'],
  ['Ankara', 'أنقرة', 'TR', 'أنقرة'],
  ['Jakarta', 'جاكارتا', 'ID', 'جاكارتا'],
  ['Islamabad', 'إسلام آباد', 'PK', 'إسلام آباد'],
  ['Washington', 'واشنطن', 'US', 'واشنطن'],
  ['Astana', 'أستانا', 'KZ', 'أستانا'],
  ['Dushanbe', 'دوشنبه', 'TJ', 'دوشنبه'],
  // Large cities that had no Arabic name, or a wrong one
  ['Basra', 'البصرة', 'IQ', 'البصرة'],
  ['Suez', 'السويس', 'EG', 'السويس'],
  ['Zarqa', 'الزرقاء', 'JO', 'الزرقاء'],
  ['Latakia', 'اللاذقية', 'SY', 'اللاذقية'],
  ['Sharjah', 'الشارقة', 'AE', 'الشارقة'],
  ['Mohammedia', 'المحمدية', 'MA', 'المحمدية'],
  ['Sohar', 'صحار', 'OM', 'صحار'],
  ['Tyre', 'صور', 'LB', 'صور'],
  ['Medina', 'المدينة المنورة', 'SA', 'المدينة المنورة'],
  ['El Obeid', 'الأبيض', 'SD', 'الأبيض'],
  ['Temara', 'تمارة', 'MA', 'تمارة'],
  ['Unaizah', 'عنيزة', 'SA', 'عنيزة'],
  ['Wad Madani', 'ود مدني', 'SD', 'ود مدني'],
  ['6th of October', 'السادس من أكتوبر', 'EG', 'مدينة السادس من أكتوبر'],
  ['Casablanca', 'الدار البيضاء', 'MA', 'الدار البيضاء'],
  ['Jeddah', 'جدة', 'SA', 'جدة'],
  ['Dubai', 'دبي', 'AE', 'دبي'],
  ['Istanbul', 'إسطنبول', 'TR', 'اسطنبول'],
] as const;

describe('well-known cities', () => {
  it.each(KNOWN_CITIES)('%s, %s', (english, arabic, country, shown) => {
    for (const typed of [english, arabic]) {
      const [first] = searchCities(typed);
      expect(first && [first.countryCode, cityName(first, 'ar')]).toEqual([country, shown]);
    }
  });

  it.each([
    ['Qena', 'EG', 'قنا'],
    ['Beni Suef', 'EG', 'بني سويف'],
    ['Fayoum', 'EG', 'الفيوم'],
    ['El Mansoura', 'EG', 'المنصورة'],
    ['Mansoura', 'EG', 'المنصورة'],
    ['El Arish', 'EG', 'العريش'],
    ['El Zagazig', 'EG', 'الزقازيق'],
    ['Al Khobar', 'SA', 'الخبر'],
    ['Hodeidah', 'YE', 'الحديدة'],
    ['Dohuk', 'IQ', 'دهوك'],
    ['Khorfakkan', 'AE', 'خورفكان'],
    ['خور فكان', 'AE', 'خورفكان'],
    ['أمدرمان', 'SD', 'أم درمان'],
    ['كيبتاون', 'ZA', 'كيب تاون'],
  ])('%s is found however it is usually spelled', (typed, country, shown) => {
    const [first] = searchCities(typed);
    expect(first && [first.countryCode, cityName(first, 'ar')]).toEqual([country, shown]);
  });

  it.each(
    Object.entries(SEARCH_NAMES).flatMap(([id, names]) =>
      names.map((name) => [name, Number(id)] as const),
    ),
  )('%s is one more spelling that finds its city (%i)', (typed, id) => {
    const found = searchCities(typed).slice(0, 5);
    expect(found.map((c) => c.id)).toContain(id);
  });

  it.each([
    ['Nice', 'Nice', 'FR'],
    ['Caen', 'Caen', 'FR'],
    ['Orléans', 'Orléans', 'CA'],
    ['Dili', 'Dili', 'TL'],
    ["Ma'an", "Ma'an", 'JO'],
    ['Maan', "Ma'an", 'JO'],
    ['Ho', 'Ho', 'GH'],
  ])('%s comes before larger cities whose names only start so', (typed, nameEn, countryCode) => {
    expect(searchCities(typed)[0]).toMatchObject({ nameEn, countryCode });
  });

  it('rank by the names of the city before spellings that are only searched for', () => {
    // Raqqa is larger, and was once Nicephorium.
    const found = searchCities('nic').map((c) => c.nameEn);
    expect(found).toContain('Nice');
    expect(found.indexOf('Raqqa') === -1 || found.indexOf('Raqqa') > found.indexOf('Nice')).toBe(
      true,
    );
  });

  it('are named as the place they are, not as the one beside it', () => {
    const settlement = findCity(284375);
    expect(settlement && [settlement.nameEn, settlement.nameAr]).toEqual([
      'Beitar Illit',
      'بيتار عيليت',
    ]);
    expect(findCity(3527545)?.timeZone).toBe('America/Mexico_City');
  });

  it('have Arabic names in Arabic letters, without vowel or direction marks', () => {
    const data = JSON.parse(
      readFileSync(join(__dirname, '../../src/features/location/data/cities.json'), 'utf8'),
    ) as { cities: [number, string, string, string, number, number, string][] };
    const amman = 250441; // عمّان keeps its shadda, which tells it from Oman
    const odd = data.cities.filter(
      ([id, , ar]) =>
        ar !== '' && id !== amman && (/[^\p{Script=Arabic}\d .-]/u.test(ar) || /\p{M}/u.test(ar)),
    );
    expect(odd).toEqual([]);

    const arab = 'AE BH DJ DZ EG IQ JO KM KW LB LY MA MR OM PS QA SA SD SO SY TN YE'.split(' ');
    const unnamed = data.cities.filter(([, , ar, , , , code]) => ar === '' && arab.includes(code));
    // Names nobody was sure of. A new one here belongs in scripts/cities/arabic-names.ts.
    expect(unnamed.length).toBeLessThanOrEqual(28);
  });
});

describe('cities that share a name', () => {
  it('show their region, in the search and in the saved label', () => {
    const springfields = searchCities('Springfield').filter((c) => c.nameEn === 'Springfield');
    expect(springfields.length).toBeGreaterThan(5);
    const areas = springfields.map((c) => cityArea(c, 'en'));
    expect(areas).toContain('Illinois, United States');
    expect(new Set(areas).size).toBe(areas.length);

    const illinois = springfields.find((c) => cityArea(c, 'en').startsWith('Illinois'));
    if (!illinois) throw new Error('Springfield, Illinois missing');
    const saved = locationOfCity(illinois, 'UTC');
    expect(placeLabel(saved, 'en')).toBe('Springfield, Illinois, United States');
    expect(placeLabel(saved, 'ar')).toBe('سبرينج فيلد، إلينوي، الولايات المتحدة');
  });

  it('show only the country when the name is the only one in it', () => {
    const [cairo] = searchCities('Cairo');
    expect(cairo && cityArea(cairo, 'en')).toBe('Egypt');
    expect(cairo && cityDetails([cairo], 'ar').get(cairo.id)).toBe('مصر');
  });

  it('show coordinates as well when the region is the same too', () => {
    const results = searchCities('Udaipur');
    const same = results.filter((c) => cityArea(c, 'en') === 'Rajasthan, India');
    expect(same).toHaveLength(2);
    const details = cityDetails(results, 'en');
    for (const city of same) {
      expect(details.get(city.id)).toMatch(/^Rajasthan, India · \d+\.\d{3}° N, \d+\.\d{3}° E$/);
    }
    expect(details.get(same[0]?.id ?? 0)).not.toBe(details.get(same[1]?.id ?? 0));
  });
});

describe('places', () => {
  const now = new Date('2026-12-12T12:00:00Z');

  it('writes saved coordinates anew, and never a name in their place', () => {
    // As version 1.1.9 saved a position away from any city.
    const atSea = {
      latitude: -30,
      longitude: -140,
      cityId: null,
      countryCode: null,
      displayName: '30.000° S, 140.000° W',
      displayNameAr: '30.000° ج، 140.000° غ',
      timeZone: 'Asia/Tokyo',
      source: 'device' as const,
    };
    expect(placeLabel(atSea, 'ar')).toBe('\u206630.000°\u2069 ج، \u2066140.000°\u2069 غ');
    expect(placeLabel(atSea, 'en')).toBe('30.000° S, 140.000° W');
    // The first versions saved a device position under a name, without a city.
    const named = { ...atSea, displayName: 'My place', displayNameAr: null };
    expect(placeLabel(named, 'ar')).toBe('My place');
    expect(placeLabel({ ...atSea, cityId: 1, displayNameAr: 'مكان' }, 'ar')).toBe('مكان');
  });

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
      displayNameAr: '\u206647.250°\u2069 ش، \u206668.590°\u2069 غ',
      timeZone: 'America/New_York',
      phoneTimeZone: 'America/New_York',
      source: 'device',
    });
  });

  describe('near a border', () => {
    const july = new Date('2027-07-01T12:00:00Z');
    const december = new Date('2027-12-01T12:00:00Z');

    it.each([
      // [place, latitude, longitude, the phone's zone, country]; the nearest city is
      // Warwick in Queensland, one in Turkey, and Portalegre in Portugal.
      ['Tenterfield', -29.05, 152.02, 'Australia/Sydney', 'AU'],
      ['Soufli', 41.19, 26.3, 'Europe/Athens', 'GR'],
      ['Valencia de Alcantara', 39.41, -7.24, 'Europe/Madrid', 'ES'],
    ])('%s takes a city of the phone zone in every season', (_, lat, lon, phone, country) => {
      for (const day of [july, december]) {
        expect(locationAtPosition(lat, lon, phone, day)).toMatchObject({
          cityId: expect.any(Number),
          countryCode: country,
          timeZone: phone,
        });
      }
    });

    it.each([
      // [place, latitude, longitude, the phone's zone]; the only city of that zone in reach is
      // Madaba in Jordan, Sharm el Sheikh in Egypt, and one in Greece.
      ['Jerusalem', 31.778, 35.235, 'Asia/Amman'],
      ['Duba in Saudi Arabia', 27.35, 35.69, 'Africa/Cairo'],
      ['Edirne in Turkey', 41.67, 26.56, 'Europe/Athens'],
      // The nearest city is Eilat, and none of Egypt is within 150 km.
      ['Taba in Egypt', 29.49, 34.89, 'Africa/Cairo'],
    ])('%s names no country when the phone is on the other side', (_, lat, lon, phone) => {
      for (const day of [july, december]) {
        expect(locationAtPosition(lat, lon, phone, day)).toMatchObject({
          cityId: null,
          countryCode: null,
          displayName: coordinatesLabel(lat, lon, 'en'),
          timeZone: phone,
        });
      }
    });

    it('takes the nearest city for a phone whose offset was set by hand', () => {
      expect(locationAtPosition(31.778, 35.235, 'Etc/GMT-3', december)).toMatchObject({
        cityId: expect.any(Number),
        timeZone: 'Asia/Jerusalem',
      });
    });

    it('takes the nearest city where the clocks are the same all year', () => {
      // Kehl in Germany, with a phone still on the time of Strasbourg across the Rhine.
      expect(locationAtPosition(48.57, 7.82, 'Europe/Paris', july)).toMatchObject({
        countryCode: 'DE',
        timeZone: 'Europe/Berlin',
      });
    });

    it('knows a zone of the phone under its older name', () => {
      // Raxaul in India, on the border with Nepal, a quarter of an hour ahead.
      for (const phone of ['Asia/Calcutta', 'Asia/Kolkata']) {
        expect(locationAtPosition(26.98, 84.85, phone, july).countryCode).toBe('IN');
      }
    });
  });

  it('is Medina for a phone on Cairo time while the clocks agree', () => {
    const at = (day: string) => locationAtPosition(24.47, 39.6, 'Africa/Cairo', new Date(day));
    expect(at('2027-07-01')).toMatchObject({
      countryCode: 'SA',
      timeZone: 'Asia/Riyadh',
      phoneTimeZone: 'Africa/Cairo',
    });
    // An hour apart in winter: only the phone's zone can be trusted, until it changes.
    expect(at('2027-12-01')).toMatchObject({ cityId: null, timeZone: 'Africa/Cairo' });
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
    { otherNames = '', country = 'SA', region = '' } = {},
  ) =>
    [
      id,
      name,
      name,
      otherNames,
      '21.4',
      '39.8',
      'P',
      feature,
      country,
      '',
      region,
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
    const data = buildCities(places, new Map(), new Map(), 'test');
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

  it('shows Arabic names without marks, and drops those not in Arabic letters', () => {
    expect(cleanArabicName('رَأْس ٱلْخَيْمَة')).toBe('رأس الخيمة');
    expect(cleanArabicName('حفر الباطن\u200e')).toBe('حفر الباطن');
    expect(cleanArabicName('قلعة سکر')).toBe('قلعة سكر');
    expect(cleanArabicName('دايتون، أوهايو')).toBe('دايتون');
    expect(cleanArabicName('Aş Şuḩār')).toBe('');
    expect(cleanArabicName('รานา')).toBe('');
    expect(cleanArabicName('براila')).toBe('');
  });

  it('takes the checked Arabic name first, then GeoNames, then Wikidata', () => {
    const rabat = 2538475;
    const temara = 2529013;
    const places = parseCities(
      [row(rabat, 'Rabat', 'PPLC', 3), row(temara, 'Temara', 'PPL', 2), row(1, 'X', 'PPL', 1)].join(
        '\n',
      ),
    );
    const alternates: Alternates = new Map();
    const ids = new Set([rabat, 1]);
    addAlternate(alternates, ['1', String(rabat), 'ar', 'رباط', '1'].join('\t'), ids);
    addAlternate(alternates, ['2', '1', 'ar', 'سين', '1'].join('\t'), ids);
    const { cities } = buildCities(places, alternates, new Map(), 'test');
    expect(cities.map((c) => c[2])).toEqual(['الرباط', 'تمارة', 'سين']);
    expect(cities[0]?.[3]).toBe('rabat|الرباط|رباط');
  });

  it('searches the untagged names of Arab countries, in Latin and Arabic letters only', () => {
    const otherNames = 'Qena,Кена,قنا,قنا';
    const places = parseCities(
      [
        row(1, 'Qina', 'PPL', 2, 'Africa/Cairo', { otherNames, country: 'EG' }),
        row(2, 'Kena', 'PPL', 1, 'Europe/Paris', { otherNames, country: 'FR' }),
      ].join('\n'),
    );
    const { cities } = buildCities(places, new Map(), new Map(), 'test');
    expect(cities.map((c) => c[3])).toEqual(['qina||qena|قنا', 'kena']);
  });

  it('refuses a table entry for a city that is not in the list', () => {
    expect(() => checkTables(parseCities(row(1, 'Only', 'PPL', 1)))).toThrow(
      /REVIEWED_NAMES has unknown ids/,
    );
  });

  it('adds the region only to cities that share a name in one country', () => {
    const regions = parseRegions(
      ['US.OH\tOhio\tOhio\t11', 'US.ME\tMaine\tMaine\t12', 'GB.ENG\tEngland\tEngland\t13'].join(
        '\n',
      ),
    );
    const us = (region: string) => ({ country: 'US', region });
    const places = parseCities(
      [
        row(1, 'Twin', 'PPL', 4, 'America/New_York', us('OH')),
        row(2, 'Twin', 'PPL', 3, 'America/New_York', us('ME')),
        row(3, 'Lone', 'PPL', 2, 'America/New_York', us('OH')),
        row(4, 'Twin', 'PPL', 1, 'Europe/London', { country: 'GB', region: 'ENG' }),
      ].join('\n'),
    );
    const alternates: Alternates = new Map();
    addAlternate(alternates, ['1', '11', 'ar', 'ولاية أوهايو'].join('\t'), new Set([11]));
    const data = buildCities(places, alternates, regions, 'test');
    expect(data.regions).toEqual([
      ['Ohio', 'أوهايو'],
      ['Maine', 'Maine'],
    ]);
    expect(data.cities.map((c) => c[9])).toEqual([0, 1, undefined, undefined]);
  });
});
