import type { UserLocation } from '@/state/settings-types';

import { ALIGNED_DEGREES } from './compass';
import { distanceKm, distanceToKaabaKm } from './qibla';

/** A position read from the phone. */
export type PhonePosition = {
  latitude: number;
  longitude: number;
  /** The radius the phone gives, in metres: about 2 in 3 readings fall inside. Null when unknown. */
  accuracy: number | null;
  /** When the phone was there, in milliseconds. */
  at: number;
};

/**
 * How far a bearing can be trusted:
 * - sure: within the few degrees that count as facing the Qibla
 * - rough: good for a general direction, never for saying the phone faces it
 * - unknown: could be nearly anything
 */
export type BearingTrust = 'sure' | 'rough' | 'unknown';

/** Where the Qibla is worked out from. */
export type Origin = { latitude: number; longitude: number; trust: BearingTrust };

/**
 * How far from the saved place the user may be: a city is one point in the
 * list, and a saved position is where the phone was then.
 */
const SAVED_PLACE_KM = 15;
/** A bearing that can be off by more than this is not shown at all. */
const ROUGH_DEGREES = 30;
/** How fast an old position goes out of date, in metres a second: a brisk walk. */
const WALK_SPEED = 1.5;
/** A phone that gives a position every few seconds is not doubted between two of them. */
export const FRESH_MS = 10_000;

/**
 * The most a bearing to the Kaaba can be off when the true position is anywhere
 * within a radius of the point it was worked out from.
 */
export function bearingError(radiusKm: number, distanceKm: number): number {
  if (radiusKm >= distanceKm) return 180;
  return (Math.asin(radiusKm / distanceKm) * 180) / Math.PI;
}

function trustOf(error: number): BearingTrust {
  if (error <= ALIGNED_DEGREES) return 'sure';
  return error <= ROUGH_DEGREES ? 'rough' : 'unknown';
}

type Place = Pick<UserLocation, 'latitude' | 'longitude'>;

const savedError = (saved: Place) =>
  bearingError(SAVED_PLACE_KM, distanceToKaabaKm(saved.latitude, saved.longitude));

function phoneError(phone: PhonePosition): number {
  // No accuracy, or a negative one, is a position the phone does not vouch for.
  if (phone.accuracy === null || phone.accuracy <= 0) return 180;
  // Twice the radius holds about 19 in 20 readings.
  return bearingError(
    (2 * phone.accuracy) / 1000,
    distanceToKaabaKm(phone.latitude, phone.longitude),
  );
}

/**
 * Whether the saved place is so near the Kaaba (about 170 km) that the bearing
 * from it can be wrong for where the user stands.
 */
export function needsPhonePosition(saved: Place): boolean {
  return trustOf(savedError(saved)) !== 'sure';
}

/**
 * The point to take the bearing from: the saved place, or near the Kaaba the
 * phone's own position once it is the better of the two.
 */
export function qiblaOrigin(saved: Place, phone: PhonePosition | null): Origin {
  const error = savedError(saved);
  const better = needsPhonePosition(saved) && phone !== null && phoneError(phone) < error;
  const from = better ? phone : saved;
  return {
    latitude: from.latitude,
    longitude: from.longitude,
    trust: trustOf(better ? phoneError(phone) : error),
  };
}

/** The accuracy of a position some time later, when the user may have walked on. */
function agedAccuracy(accuracy: number, at: number, now: number): number {
  return accuracy + (Math.max(0, now - at) / 1000) * WALK_SPEED;
}

/** What a position is worth now: less and less once no new one has come for a while. */
export function positionAt(position: PhonePosition, now: number): PhonePosition {
  const { accuracy, at } = position;
  if (accuracy === null || accuracy <= 0 || now - at < FRESH_MS) return position;
  return { ...position, accuracy: agedAccuracy(accuracy, at, now) };
}

/**
 * Keeps the better of two positions, so that one poor reading does not take
 * the direction away. Two that cannot both be right mean that the phone has
 * moved, in a car for example: the new one then counts, however poor.
 */
export function betterPosition(previous: PhonePosition | null, next: PhonePosition): PhonePosition {
  if (previous === null || previous.accuracy === null || previous.accuracy <= 0) return next;
  if (next.accuracy === null || next.accuracy <= 0) return previous;
  const moved = distanceKm(previous, next) * 1000 > previous.accuracy + next.accuracy;
  if (moved || next.accuracy <= agedAccuracy(previous.accuracy, previous.at, next.at)) return next;
  return previous;
}
