import { normalizeDegrees, signedDegrees } from './qibla';

/** Within this many degrees of the Qibla, the phone counts as facing it. */
export const ALIGNED_DEGREES = 5;

/**
 * Smooths compass readings: each reading moves the shown heading part of the
 * way, along the shorter turn, so 359 to 1 degree is a 2 degree step.
 */
export function smoothHeading(previous: number | null, reading: number, factor = 0.25): number {
  if (previous === null) return normalizeDegrees(reading);
  return normalizeDegrees(previous + factor * signedDegrees(reading - previous));
}

/** How far to turn to face the bearing: positive is clockwise (to the right). */
export function turnTo(heading: number, bearing: number): number {
  return signedDegrees(bearing - heading);
}

/** Android reports sensor accuracy from 0 (unreliable) to 3 (high); 0 and 1 need calibration. */
export function needsCalibration(accuracy: number): boolean {
  return accuracy <= 1;
}
