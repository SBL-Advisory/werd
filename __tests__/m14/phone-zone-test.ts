/**
 * @jest-environment node
 */
import { MIGRATIONS, migrate } from '@/db/migrations';
import {
  loadAppSettings,
  loadLocation,
  saveAppSetting,
  saveLocation,
  savePhoneZone,
} from '@/db/settings-repository';
import type { Database } from '@/db/types';
import {
  hasLeftKeptZone,
  isPlaceInDoubt,
  phoneZoneToRemember,
  readsDifferently,
  samePlaceZone,
  sameClock,
  zoneElsewhere,
  zoneToAskAbout,
} from '@/features/location/phone-zone';
import { findCity, searchCities } from '@/features/location/cities';
import { isZoneNearby, locationOfCity, ownZoneToRestore } from '@/features/location/place';
import { countryOfZone, namesOf, presentName } from '@/features/location/zones';
import cityData from '@/features/location/data/cities.json';
import type { UserLocation } from '@/state/settings-types';

import { memoryDatabase } from '../helpers/node-sqlite';

let mockPhoneZone = 'Africa/Cairo';
jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: mockPhoneZone }],
  getLocales: () => [],
}));

const WINTER = new Date('2027-01-15T12:00:00Z');
/** Cairo's clock then reads as Makkah's does. */
const SUMMER = new Date('2027-05-15T12:00:00Z');

/** Cairo, saved with the phone on Cairo's zone. */
const cairo: UserLocation = {
  latitude: 30.06,
  longitude: 31.25,
  cityId: 360630,
  countryCode: 'EG',
  displayName: 'Cairo, Egypt',
  displayNameAr: null,
  timeZone: 'Africa/Cairo',
  phoneTimeZone: 'Africa/Cairo',
  source: 'manual',
};

beforeEach(() => {
  mockPhoneZone = 'Africa/Cairo';
  jest.useFakeTimers({ now: WINTER });
});
afterEach(() => jest.useRealTimers());

describe('two zones are the same clock', () => {
  it.each([
    ['Asia/Calcutta', 'Asia/Kolkata'],
    ['Asia/Kuwait', 'Asia/Riyadh'],
    ['US/Eastern', 'America/New_York'],
    // A day or two apart when the clocks change, and otherwise alike.
    ['Asia/Hebron', 'Asia/Jerusalem'],
  ])('%s and %s', (a, b) => {
    expect(sameClock(a, b)).toBe(true);
  });

  it.each([
    ['Africa/Cairo', 'Asia/Riyadh'],
    ['Europe/London', 'Africa/Abidjan'],
    ['Australia/Brisbane', 'Australia/Sydney'],
    // About a month apart, in spring only.
    ['Africa/Cairo', 'Europe/Athens'],
  ])('but not %s and %s, whatever the season', (a, b) => {
    for (const now of [WINTER, SUMMER, new Date('2027-07-01T12:00:00Z')]) {
      expect(sameClock(a, b, now)).toBe(false);
      expect(sameClock(b, a, now)).toBe(false);
    }
  });

  it('is false for a zone the phone does not know', () => {
    expect(sameClock('Nowhere/Unknown', 'Asia/Riyadh')).toBe(false);
  });
});

describe('the table of zone names', () => {
  it('knows the country of every zone in the city list', () => {
    expect(cityData.zones.filter((zone) => !countryOfZone(zone))).toEqual([]);
  });

  it('gives an older name its present one, but keeps the zones of two countries apart', () => {
    expect(['Asia/Calcutta', 'US/Eastern', 'Egypt', 'Europe/Kiev'].map(presentName)).toEqual([
      'Asia/Kolkata',
      'America/New_York',
      'Africa/Cairo',
      'Europe/Kyiv',
    ]);
    // The tz database links these to Riyadh, Qatar and Abidjan.
    for (const zone of ['Asia/Kuwait', 'Asia/Aden', 'Asia/Bahrain', 'Atlantic/Reykjavik']) {
      expect(presentName(zone)).toBe(zone);
    }
    expect(presentName('Iceland')).toBe('Atlantic/Reykjavik');
    expect(namesOf('Asia/Yangon')).toEqual(['Asia/Yangon', 'Asia/Rangoon']);
  });
});

describe('going from one zone to another', () => {
  it.each([
    ['Asia/Hebron', 'Asia/Gaza'],
    ['Asia/Hebron', 'Asia/Jerusalem'],
    ['Asia/Gaza', 'Israel'],
    ['Africa/Casablanca', 'Africa/El_Aaiun'],
    ['America/Indiana/Vevay', 'America/Indiana/Indianapolis'],
    ['America/New_York', 'America/Detroit'],
    // An offset set by hand, on the same clock.
    ['Asia/Riyadh', 'Etc/GMT-3'],
  ])('is no journey between %s and %s', (a, b) => {
    // In Palestine the clocks change a day or more after those of the neighbour.
    for (const day of ['2027-01-15', '2027-03-26', '2027-03-27', '2027-07-01', '2027-10-30']) {
      const now = new Date(`${day}T12:00:00Z`);
      expect(samePlaceZone(a, b, now)).toBe(true);
      expect(samePlaceZone(b, a, now)).toBe(true);
    }
  });

  it.each([
    ['Asia/Kuwait', 'Asia/Riyadh'],
    ['Europe/Paris', 'Europe/Berlin'],
    ['America/New_York', 'America/Toronto'],
    ['America/New_York', 'America/Chicago'],
    ['Africa/Cairo', 'Etc/GMT-3'],
  ])('is one between %s and %s', (a, b) => {
    expect(samePlaceZone(a, b)).toBe(false);
    expect(samePlaceZone(b, a)).toBe(false);
  });
});

describe('the place is asked about', () => {
  it.each([
    'Europe/Istanbul',
    'Asia/Amman',
    'Asia/Baghdad',
    'Asia/Damascus',
    'Asia/Kuwait',
    'Asia/Qatar',
    'Asia/Bahrain',
    'Asia/Aden',
    'Africa/Nairobi',
    'Europe/Moscow',
  ])('once the phone goes from %s to Makkah, on the same clock all year, and back', (home) => {
    const saved = { ...cairo, timeZone: home, phoneTimeZone: home };
    const makkah = { ...cairo, cityId: 104515, timeZone: 'Asia/Riyadh', phoneTimeZone: home };
    for (const now of [WINTER, SUMMER]) {
      jest.setSystemTime(now);
      expect(zoneToAskAbout(saved, 'Asia/Riyadh', null)).toBe('Asia/Riyadh');
      // Makkah chosen before leaving: nothing to ask there, but there is at home again.
      expect(phoneZoneToRemember(makkah, home)).toBeUndefined();
      const there = phoneZoneToRemember(makkah, 'Asia/Riyadh');
      expect(there).toBe('Asia/Riyadh');
      expect(zoneToAskAbout({ ...makkah, phoneTimeZone: there }, home, null)).toBe(home);
    }
  });

  it.each([
    ['in winter', WINTER],
    ['in summer, when both clocks read the same', SUMMER],
  ])('once the phone goes from Cairo to Makkah, %s', (_, now) => {
    jest.setSystemTime(now);
    expect(zoneToAskAbout(cairo, 'Asia/Riyadh', null)).toBe('Asia/Riyadh');
  });

  it('for a position read in Medina while the phone was still on Cairo time', () => {
    const medina = { ...cairo, cityId: null, displayName: '24.470° N, 39.600° E' };
    expect(zoneToAskAbout(medina, 'Asia/Riyadh', null)).toBe('Asia/Riyadh');
  });

  it('for another zone set by hand, where the rules for Cairo are out of date', () => {
    for (const zone of ['Europe/Moscow', 'Etc/GMT-3']) {
      expect(zoneToAskAbout(cairo, zone, null)).toBe(zone);
      expect(readsDifferently(cairo, zone)).toBe(true);
    }
  });
});

describe('the place is not asked about', () => {
  it('when daylight saving time starts or ends', () => {
    for (const day of ['2027-04-29', '2027-04-30', '2027-10-28', '2027-10-29']) {
      jest.setSystemTime(new Date(`${day}T12:00:00Z`));
      expect(zoneToAskAbout(cairo, 'Africa/Cairo', null)).toBeNull();
    }
  });

  it('when only the name of the zone changes', () => {
    const delhi = { ...cairo, timeZone: 'Asia/Kolkata', phoneTimeZone: 'Asia/Calcutta' };
    expect(zoneToAskAbout(delhi, 'Asia/Kolkata', null)).toBeNull();
  });

  it("when it is the family's, and the phone stays where it was", () => {
    const fromAbroad = { ...cairo, phoneTimeZone: 'America/New_York' };
    for (const now of [WINTER, SUMMER]) {
      jest.setSystemTime(now);
      expect(zoneToAskAbout(fromAbroad, 'America/New_York', null)).toBeNull();
    }
  });

  it('when the phone comes to be on the zone of the place', () => {
    const plannedTrip = { ...cairo, timeZone: 'Asia/Riyadh' };
    expect(zoneToAskAbout(plannedTrip, 'Asia/Riyadh', null)).toBeNull();
  });

  it.each(['UTC', 'GMT', 'Etc/UTC', 'Nowhere/Unknown'])(
    'by a phone on %s, which says nothing',
    (z) => {
      expect(zoneToAskAbout(cairo, z, null)).toBeNull();
      expect(readsDifferently(cairo, z)).toBe(false);
    },
  );
});

describe('an answer to keep the place', () => {
  it('holds in the zone it was given in, under any name, and in no other', () => {
    expect(zoneToAskAbout(cairo, 'Asia/Riyadh', 'Asia/Riyadh')).toBeNull();
    expect(zoneToAskAbout(cairo, 'Asia/Kolkata', 'Asia/Calcutta')).toBeNull();
    // Kept while changing planes in Doha, on the clock of Makkah.
    expect(zoneToAskAbout(cairo, 'Asia/Riyadh', 'Asia/Qatar')).toBe('Asia/Riyadh');
  });

  it('is forgotten at home again and in any other zone', () => {
    expect(hasLeftKeptZone('Asia/Riyadh', 'Africa/Cairo')).toBe(true);
    expect(hasLeftKeptZone('Asia/Qatar', 'Asia/Riyadh')).toBe(true);
    expect(hasLeftKeptZone('Asia/Riyadh', 'Asia/Riyadh')).toBe(false);
    // A phone that has lost its zone has not left.
    expect(hasLeftKeptZone('Asia/Riyadh', 'UTC')).toBe(false);
  });

  it('does not say that the user is at the place', () => {
    expect(zoneElsewhere(cairo, 'Asia/Riyadh')).toBe('Asia/Riyadh');
    expect(zoneElsewhere(cairo, 'Africa/Cairo')).toBeNull();
  });
});

/** The largest city of this name, saved with the phone on this zone. */
const saved = (name: string, phoneZone: string) =>
  locationOfCity(searchCities(name)[0]!, phoneZone);

describe('a zone close to the place', () => {
  it.each([
    ['Basel', 'Europe/Zurich', 'Europe/Paris'],
    ['Basel', 'Europe/Zurich', 'Europe/Berlin'],
    ['Johor Bahru', 'Asia/Kuala_Lumpur', 'Asia/Singapore'],
    ['Khobar', 'Asia/Riyadh', 'Asia/Bahrain'],
    ['Ceuta', 'Africa/Ceuta', 'Africa/Casablanca'],
    ['Aqaba', 'Asia/Amman', 'Asia/Jerusalem'],
    ['Columbus, Georgia', 'America/New_York', 'America/Chicago'],
  ])('is found from %s (%s) in %s', (name, home, away) => {
    const place = saved(name.split(',')[0]!, home);
    // Columbus, Ohio is larger.
    const georgia = { ...place, latitude: 32.46, longitude: -84.99 };
    expect(isZoneNearby(name.includes(',') ? georgia : place, away)).toBe(true);
  });

  it.each([
    ['Kuwait City', 'Asia/Kuwait', 'Asia/Riyadh'],
    ['Manama', 'Asia/Bahrain', 'Asia/Riyadh'],
    ['Aqaba', 'Asia/Amman', 'Asia/Riyadh'],
    ['Cairo', 'Africa/Cairo', 'Asia/Qatar'],
    ['Cairo', 'Africa/Cairo', 'Etc/GMT-3'],
    // The list has Hanoi itself on this zone.
    ['Hanoi', 'Asia/Ho_Chi_Minh', 'Asia/Bangkok'],
  ])('is none from %s (%s) in %s', (name, home, away) => {
    expect(isZoneNearby(saved(name, home), away)).toBe(false);
  });

  it('is answered for once', () => {
    const basel = saved('Basel', 'Europe/Zurich');
    expect(zoneToAskAbout(basel, 'Europe/Paris', null, ['Europe/Paris'])).toBeNull();
    expect(zoneToAskAbout(basel, 'Europe/Berlin', null, ['Europe/Paris'])).toBe('Europe/Berlin');
  });
});

describe("a city that the list has on a neighbour's zone", () => {
  // Phones in Hanoi are on Asia/Ho_Chi_Minh.
  const VIETNAM = 'Asia/Ho_Chi_Minh';

  it('is on the zone of its country too', () => {
    const hanoi = saved('Hanoi', 'Africa/Cairo');
    expect(hanoi).toMatchObject({ countryCode: 'VN', timeZone: 'Asia/Bangkok' });
    // Chosen before leaving Cairo.
    expect(zoneToAskAbout(hanoi, VIETNAM, null)).toBeNull();
    expect(phoneZoneToRemember(hanoi, VIETNAM)).toBe(VIETNAM);
    // Saved by the released version.
    expect(phoneZoneToRemember({ ...hanoi, phoneTimeZone: undefined }, VIETNAM)).toBe(VIETNAM);
    expect(isPlaceInDoubt(hanoi, VIETNAM)).toBe(false);
  });

  it('is asked about in the country of that neighbour', () => {
    const hanoi = saved('Hanoi', VIETNAM);
    expect(zoneToAskAbout(hanoi, 'Asia/Bangkok', null)).toBe('Asia/Bangkok');
    expect(phoneZoneToRemember(hanoi, 'Asia/Bangkok')).toBeUndefined();
    expect(zoneToAskAbout(hanoi, VIETNAM, null)).toBeNull();
  });

  it('gets its times back after another zone was used for it', () => {
    const riyadh = { timeZone: 'Asia/Riyadh', phoneTimeZone: 'Asia/Riyadh' };
    const hanoi = { ...saved('Hanoi', VIETNAM), ...riyadh };
    expect(ownZoneToRestore(hanoi, VIETNAM)).toBe('Asia/Bangkok');
  });

  it('keeps that zone where its country has none', () => {
    const pristina = saved('Pristina', 'Europe/Belgrade');
    expect(pristina.countryCode).toBe('XK');
    expect(zoneToAskAbout(pristina, 'Europe/Belgrade', null)).toBeNull();
    expect(isPlaceInDoubt(pristina, 'Europe/Belgrade')).toBe(false);
  });
});

describe('the place is in doubt', () => {
  it('for a city chosen by hand far from the phone, although nothing is asked', () => {
    for (const phoneTimeZone of ['Asia/Riyadh', undefined]) {
      const family = { ...cairo, phoneTimeZone };
      expect(zoneToAskAbout(family, 'Asia/Riyadh', null)).toBeNull();
      expect(isPlaceInDoubt(family, 'Asia/Riyadh')).toBe(true);
      expect(isPlaceInDoubt(family, 'Africa/Cairo')).toBe(false);
      expect(isPlaceInDoubt(family, 'UTC')).toBe(false);
    }
  });

  it('not within one country or in Palestine, unless the zone has changed', () => {
    const newYork = saved('New York City', 'America/Los_Angeles');
    expect(isPlaceInDoubt(newYork, 'America/Los_Angeles')).toBe(false);
    expect(isPlaceInDoubt(saved('New York City', 'America/New_York'), 'America/Chicago')).toBe(
      true,
    );
    const ramallah = saved('Ramallah', 'Asia/Jerusalem');
    expect(isPlaceInDoubt(ramallah, 'Asia/Jerusalem')).toBe(false);
  });
});

describe("the phone's zone is remembered", () => {
  it('when the phone arrives on the zone of the place, so that going home is a change', () => {
    const makkah = { ...cairo, cityId: 104515, timeZone: 'Asia/Riyadh' };
    const zone = phoneZoneToRemember(makkah, 'Asia/Riyadh');
    expect(zone).toBe('Asia/Riyadh');
    expect(zoneToAskAbout({ ...makkah, phoneTimeZone: zone }, 'Africa/Cairo', null)).toBe(
      'Africa/Cairo',
    );
  });

  it('only once, and never from a phone that is elsewhere', () => {
    expect(phoneZoneToRemember(cairo, 'Africa/Cairo')).toBeUndefined();
    expect(phoneZoneToRemember(cairo, 'Asia/Riyadh')).toBeUndefined();
    const unknown = { ...cairo, phoneTimeZone: undefined };
    expect(phoneZoneToRemember(unknown, 'Asia/Riyadh')).toBeUndefined();
    expect(phoneZoneToRemember(unknown, 'Africa/Cairo')).toBe('Africa/Cairo');
  });
});

describe('a place saved by the released version', () => {
  let db: Database;

  /** What `loadLocation` then says, and whether the user is asked. */
  async function open(
    source: 'device' | 'manual',
    savedAt: string,
    phoneZone: string,
    now: Date,
    [country, zone] = ['EG', 'Africa/Cairo'],
  ) {
    db = memoryDatabase();
    await migrate(db, MIGRATIONS.slice(0, 4));
    await db.runAsync(
      `INSERT INTO user_location (id, latitude, longitude, city_id, country_code, display_name,
         time_zone, source, updated_at)
       VALUES (1, 30.06, 31.25, 360630, '${country}', 'A city', '${zone}', '${source}', '${savedAt}')`,
    );
    await migrate(db);
    mockPhoneZone = phoneZone;
    jest.setSystemTime(now);
    const location = await loadLocation(db);
    if (!location) throw new Error('No location');
    return { location, asked: zoneToAskAbout(location, phoneZone, null) };
  }

  it('is not asked about where the phone still is on its clock', async () => {
    const { location, asked } = await open('device', '2026-12-01', 'Africa/Cairo', WINTER);
    expect(asked).toBeNull();
    // From now on it is known, so the next trip is noticed.
    await savePhoneZone(db, phoneZoneToRemember(location, 'Africa/Cairo')!);
    expect((await loadLocation(db))?.phoneTimeZone).toBe('Africa/Cairo');
  });

  it('is asked about when it was read from a phone that is elsewhere now', async () => {
    expect((await open('device', '2026-12-01', 'Asia/Riyadh', WINTER)).asked).toBe('Asia/Riyadh');
    // The clocks agree today, but they did not when it was saved.
    expect((await open('device', '2026-12-01', 'Asia/Riyadh', SUMMER)).asked).toBe('Asia/Riyadh');
  });

  it('is asked about in Saudi Arabia when it was read in a country on the same clock', async () => {
    const kuwait: [string, string] = ['KW', 'Asia/Kuwait'];
    const inRiyadh = await open('device', '2026-12-01', 'Asia/Riyadh', WINTER, kuwait);
    expect(inRiyadh.asked).toBe('Asia/Riyadh');
    // Elsewhere on that clock it cannot be told from a phone that always had this zone.
    expect((await open('device', '2026-12-01', 'Asia/Qatar', WINTER, kuwait)).asked).toBeNull();
    // Many who live there have chosen a city of their family.
    expect((await open('manual', '2026-12-01', 'Asia/Riyadh', WINTER, kuwait)).asked).toBeNull();
    const saudi: [string, string] = ['SA', 'Asia/Riyadh'];
    expect((await open('device', '2026-12-01', 'Asia/Riyadh', WINTER, saudi)).asked).toBeNull();
  });

  it('is not asked about when it was chosen by hand, maybe for the family', async () => {
    expect((await open('manual', '2026-12-01', 'America/New_York', WINTER)).asked).toBeNull();
    expect((await open('manual', '2026-12-01', 'America/New_York', SUMMER)).asked).toBeNull();
  });
});

describe("the city's own zone", () => {
  const onRiyadhTime = { ...cairo, timeZone: 'Asia/Riyadh', phoneTimeZone: 'Asia/Riyadh' };

  it('is offered again once the phone is back on it', () => {
    expect(findCity(360630)?.timeZone).toBe('Africa/Cairo');
    expect(ownZoneToRestore(onRiyadhTime, 'Africa/Cairo')).toBe('Africa/Cairo');
    const newYork = { ...cairo, cityId: 5128581, countryCode: 'US', timeZone: 'America/Chicago' };
    expect(ownZoneToRestore(newYork, 'America/New_York')).toBe('America/New_York');
  });

  it('is not offered elsewhere, or to a place without a city', () => {
    expect(ownZoneToRestore(onRiyadhTime, 'Asia/Dubai')).toBeNull();
    expect(ownZoneToRestore(cairo, 'Asia/Riyadh')).toBeNull();
    expect(ownZoneToRestore(cairo, 'Africa/Cairo')).toBeNull();
    expect(ownZoneToRestore({ ...onRiyadhTime, cityId: null }, 'Africa/Cairo')).toBeNull();
  });
});

describe('saving', () => {
  it("keeps the phone's zone with the place, and the answer", async () => {
    const db = memoryDatabase();
    await migrate(db);
    await saveLocation(db, { ...cairo, phoneTimeZone: 'America/New_York' });
    expect((await loadLocation(db))?.phoneTimeZone).toBe('America/New_York');
    // A new place brings its own, or none.
    await saveLocation(db, { ...cairo, phoneTimeZone: undefined });
    expect((await loadLocation(db))?.phoneTimeZone).toBeUndefined();
    await saveAppSetting(db, 'keptInZone', 'Asia/Riyadh');
    expect((await loadAppSettings(db)).keptInZone).toBe('Asia/Riyadh');
    await saveAppSetting(db, 'keptInZone', 5 as never);
    expect((await loadAppSettings(db)).keptInZone).toBeNull();
    await saveAppSetting(db, 'keptNearbyZones', ['Europe/Paris', 5 as never]);
    expect((await loadAppSettings(db)).keptNearbyZones).toEqual(['Europe/Paris']);
  });
});
