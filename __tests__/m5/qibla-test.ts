import {
  compassFollowsScreen,
  LOWEST_RELIABLE_ACCURACY,
  needsCalibration,
  smoothHeading,
  turnTo,
} from '@/features/qibla/domain/compass';
import { decimalYear, magneticDeclination } from '@/features/qibla/domain/declination';
import {
  distanceToKaabaKm,
  KAABA,
  normalizeDegrees,
  qiblaBearing,
  signedDegrees,
} from '@/features/qibla/domain/qibla';

import { WMM_TEST_VALUES } from './wmm-test-values';

describe('magneticDeclination', () => {
  // NOAA publishes declinations rounded to 0.01 degrees.
  it.each(WMM_TEST_VALUES)(
    'matches NOAA at %f, %f km, %f, %f',
    (year, altitude, latitude, longitude, expected) => {
      expect(magneticDeclination(latitude, longitude, year, altitude)).toBeCloseTo(expected, 1);
      expect(
        Math.abs(magneticDeclination(latitude, longitude, year, altitude) - expected),
      ).toBeLessThan(0.006);
    },
  );

  it('turns a date into a decimal year', () => {
    expect(decimalYear(new Date(Date.UTC(2026, 0, 1)))).toBe(2026);
    expect(decimalYear(new Date(Date.UTC(2027, 6, 2, 12)))).toBeCloseTo(2027.5, 2);
  });
});

/**
 * An independent way to the same bearing: the plane through a place, the
 * Earth's centre and the Kaaba, measured against the place's north and east.
 */
function vectorBearing(latitude: number, longitude: number): number {
  const rad = Math.PI / 180;
  const unit = (lat: number, lon: number) => [
    Math.cos(lat * rad) * Math.cos(lon * rad),
    Math.cos(lat * rad) * Math.sin(lon * rad),
    Math.sin(lat * rad),
  ];
  const cross = (a: number[], b: number[]) => [
    a[1]! * b[2]! - a[2]! * b[1]!,
    a[2]! * b[0]! - a[0]! * b[2]!,
    a[0]! * b[1]! - a[1]! * b[0]!,
  ];
  const dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  const here = unit(latitude, longitude);
  const target = unit(KAABA.latitude, KAABA.longitude);
  const east = cross([0, 0, 1], here);
  const north = cross(here, east);
  const toward = cross(cross(here, target), here);
  return normalizeDegrees((Math.atan2(dot(toward, east), dot(toward, north)) * 180) / Math.PI);
}

describe('qiblaBearing', () => {
  it.each([
    ['Toronto', 43.6532, -79.3832],
    ['Kuala Lumpur', 3.139, 101.6869],
    ['London', 51.5074, -0.1278],
    ['Jakarta', -6.2088, 106.8456],
    ['Cape Town', -33.9249, 18.4241],
    ['Anchorage', 61.2181, -149.9003],
    ['Wellington', -41.2865, 174.7762],
    ['Medina', 24.5247, 39.5692],
  ])('agrees with the vector method for %s', (_name, latitude, longitude) => {
    expect(qiblaBearing(latitude, longitude)).toBeCloseTo(vectorBearing(latitude, longitude), 6);
  });

  it('points straight along the meridian north or south of the Kaaba', () => {
    expect(qiblaBearing(0, KAABA.longitude)).toBeCloseTo(0, 6);
    expect(qiblaBearing(50, KAABA.longitude)).toBeCloseTo(180, 6);
  });

  it('has no direction at the Kaaba itself', () => {
    expect(qiblaBearing(KAABA.latitude, KAABA.longitude)).toBeNull();
  });

  it('measures the distance to the Kaaba', () => {
    expect(distanceToKaabaKm(KAABA.latitude, KAABA.longitude)).toBeCloseTo(0, 6);
    // One degree of latitude is about 111.2 km on the mean sphere.
    expect(distanceToKaabaKm(KAABA.latitude + 1, KAABA.longitude)).toBeCloseTo(111.2, 0);
  });

  it('normalises angles', () => {
    expect(normalizeDegrees(-90)).toBe(270);
    expect(normalizeDegrees(720)).toBe(0);
    expect(signedDegrees(270)).toBe(-90);
    expect(signedDegrees(180)).toBe(180);
  });
});

describe('compass', () => {
  it('smooths along the shorter turn, across north', () => {
    expect(smoothHeading(null, 370)).toBe(10);
    expect(smoothHeading(359, 3, 0.5)).toBeCloseTo(1, 6);
    expect(smoothHeading(1, 357, 0.5)).toBeCloseTo(359, 6);
    expect(smoothHeading(90, 180, 0.25)).toBeCloseTo(112.5, 6);
  });

  it('says which way to turn, and how far', () => {
    expect(turnTo(0, 58)).toBe(58);
    expect(turnTo(300, 58)).toBe(118);
    expect(turnTo(100, 58)).toBe(-42);
    expect(turnTo(240, 58)).toBe(178);
  });

  it('asks for calibration at low sensor accuracy', () => {
    const android = [0, 1, 2, 3].map((a) => needsCalibration(a, LOWEST_RELIABLE_ACCURACY.android));
    expect(android).toEqual([true, true, false, false]);
    // On iOS level 2 is a heading that may be 20 to 35 degrees off.
    const ios = [0, 1, 2, 3].map((a) => needsCalibration(a, LOWEST_RELIABLE_ACCURACY.ios));
    expect(ios).toEqual([true, true, true, false]);
  });

  it('is not read against the screen on an iPad, or on its side on iOS', () => {
    const upright = { isPad: false, width: 390, height: 844 };
    const sideways = { isPad: false, width: 844, height: 390 };
    expect(compassFollowsScreen({ os: 'ios', ...upright })).toBe(true);
    expect(compassFollowsScreen({ os: 'ios', ...sideways })).toBe(false);
    expect(compassFollowsScreen({ os: 'ios', ...upright, isPad: true })).toBe(false);
    expect(compassFollowsScreen({ os: 'android', ...sideways })).toBe(true);
  });
});
