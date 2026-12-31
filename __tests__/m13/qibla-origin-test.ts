import {
  bearingError,
  betterPosition,
  needsPhonePosition,
  positionAt,
  qiblaOrigin,
  type PhonePosition,
} from '@/features/qibla/domain/origin';
import { KAABA, qiblaBearing, signedDegrees } from '@/features/qibla/domain/qibla';

/** One degree of latitude is about 111.2 km. */
const northOfKaaba = (km: number) => ({
  latitude: KAABA.latitude + km / 111.195,
  longitude: KAABA.longitude,
});
const phoneAt = (km: number, accuracy: number | null, at = 0): PhonePosition => ({
  ...northOfKaaba(km),
  accuracy,
  at,
});

describe('bearingError', () => {
  it('grows as the Kaaba gets closer', () => {
    expect(bearingError(10, 1000)).toBeCloseTo(0.57, 2);
    expect(bearingError(10, 20)).toBeCloseTo(30, 6);
    expect(bearingError(20, 20)).toBe(180);
    expect(bearingError(1, 0)).toBe(180);
  });
});

describe('needsPhonePosition', () => {
  it.each([
    ['Makkah', 21.42664, 39.82563, true],
    ['Jeddah', 21.49012, 39.18624, true],
    ["Ta'if", 21.27028, 40.41583, true],
    ['Medina', 24.46861, 39.61417, false],
    ['Riyadh', 24.68773, 46.72185, false],
    ['Cairo', 30.06263, 31.24967, false],
  ])('for %s', (_name, latitude, longitude, needed) => {
    expect(needsPhonePosition({ latitude, longitude })).toBe(needed);
  });

  it('is within about 170 km', () => {
    expect(needsPhonePosition(northOfKaaba(170))).toBe(true);
    expect(needsPhonePosition(northOfKaaba(175))).toBe(false);
  });
});

describe('qiblaOrigin', () => {
  it('is the saved place far from the Kaaba, whatever the phone says', () => {
    const saved = northOfKaaba(1000);
    expect(qiblaOrigin(saved, phoneAt(500, 5))).toEqual({ ...saved, trust: 'sure' });
  });

  it('gives no direction from a place saved in Makkah, and a rough one from Jeddah', () => {
    expect(qiblaOrigin(northOfKaaba(0.5), null).trust).toBe('unknown');
    expect(qiblaOrigin(northOfKaaba(25), null).trust).toBe('unknown');
    expect(qiblaOrigin(northOfKaaba(68), null).trust).toBe('rough');
  });

  it.each([
    // The closer, the better the position must be.
    [5, 200, 'sure'],
    [5, 500, 'rough'],
    [1, 40, 'sure'],
    [1, 50, 'rough'],
    [0.3, 10, 'sure'],
    [0.3, 50, 'rough'],
    [0.3, 80, 'unknown'],
  ])('at %f km with a radius of %f m is %s', (km, accuracy, trust) => {
    const phone = phoneAt(km, accuracy);
    const origin = qiblaOrigin(northOfKaaba(0.5), phone);
    expect(origin.trust).toBe(trust);
    if (trust !== 'unknown') expect(origin.latitude).toBe(phone.latitude);
  });

  it('does not use a position the phone gives no accuracy for', () => {
    const saved = northOfKaaba(68);
    for (const accuracy of [null, 0, -1]) {
      expect(qiblaOrigin(saved, phoneAt(1, accuracy))).toEqual({ ...saved, trust: 'rough' });
    }
  });

  it('keeps the saved place when the phone knows even less', () => {
    const saved = northOfKaaba(68);
    expect(qiblaOrigin(saved, phoneAt(60, 20_000))).toEqual({ ...saved, trust: 'rough' });
  });

  it('follows the phone when it is far from the saved place', () => {
    expect(qiblaOrigin(northOfKaaba(0.5), phoneAt(1200, 2000)).trust).toBe('sure');
  });
});

describe('betterPosition', () => {
  it('takes a better one, and keeps a good one over a poor one', () => {
    const good = phoneAt(1, 10);
    const poor = phoneAt(1, 100, 2000);
    expect(betterPosition(null, poor)).toBe(poor);
    expect(betterPosition(poor, good)).toBe(good);
    expect(betterPosition(good, poor)).toBe(good);
  });

  it('gives way to a new one once the user may have walked on', () => {
    const next = phoneAt(1, 100, 61_000);
    expect(betterPosition(phoneAt(1, 10), next)).toBe(next);
  });

  it('takes a poorer one that shows the phone has moved', () => {
    const next = phoneAt(1.05, 30, 2000);
    expect(betterPosition(phoneAt(1, 5), next)).toBe(next);
    expect(betterPosition(phoneAt(1.02, 5), next).accuracy).toBe(5);
  });

  it('never prefers a position without an accuracy', () => {
    const good = phoneAt(1, 10);
    expect(betterPosition(phoneAt(1, null), good)).toBe(good);
    expect(betterPosition(good, phoneAt(1, null))).toBe(good);
  });
});

describe('positionAt', () => {
  it('counts a position for less from ten seconds on, from when it was taken', () => {
    const position = phoneAt(1, 20);
    expect(positionAt(position, 9000)).toBe(position);
    expect(positionAt(position, 10_000).accuracy).toBe(35);
    expect(positionAt(position, 60_000).accuracy).toBe(110);
    expect(positionAt(phoneAt(1, null), 60_000).accuracy).toBeNull();
  });
});

describe('a phone on the move near the Kaaba', () => {
  /** `south` km south of the Kaaba, after `seconds` eastward at `speed` metres a second. */
  const moving = (south: number, speed: number, seconds: number) => ({
    latitude: KAABA.latitude - south / 111.195,
    longitude:
      KAABA.longitude +
      (speed * seconds) / 1000 / (111.195 * Math.cos((KAABA.latitude * Math.PI) / 180)),
  });
  const errorAt = (from: PhonePosition, true_: { latitude: number; longitude: number }) =>
    Math.abs(
      signedDegrees(
        qiblaBearing(from.latitude, from.longitude)! -
          qiblaBearing(true_.latitude, true_.longitude)!,
      ),
    );

  it('is never sure of an old point in a car, after one good position and poorer ones', () => {
    let best: PhonePosition = { ...moving(1, 15, 0), accuracy: 5, at: 0 };
    for (let s = 2; s <= 60; s += 2) {
      const now = moving(1, 15, s);
      best = betterPosition(best, { ...now, accuracy: 30, at: s * 1000 });
      const shown = positionAt(best, s * 1000);
      if (qiblaOrigin(northOfKaaba(0.5), shown).trust === 'sure') {
        expect(errorAt(shown, now)).toBeLessThan(5);
      }
    }
  });

  it('is never sure of an old point on foot, when no new position comes', () => {
    const last: PhonePosition = { ...moving(0.4, 1.4, 0), accuracy: 8, at: 0 };
    const trustAt = (s: number) => qiblaOrigin(northOfKaaba(0.5), positionAt(last, s * 1000)).trust;
    expect(trustAt(5)).toBe('sure');
    for (let s = 10; s <= 120; s += 5) expect(trustAt(s)).not.toBe('sure');
  });
});
