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

/**
 * The lowest compass accuracy to rely on, from 0 (unreliable) to 3 (high).
 * Android names the levels itself. On iOS expo-location makes them from the
 * error in degrees, and its level 2 is an error of 20 to 35 degrees.
 */
export const LOWEST_RELIABLE_ACCURACY = { android: 2, ios: 3 } as const;

/** Whether the reading is too poor to say that the phone faces the Qibla. */
export function needsCalibration(accuracy: number, lowestReliable: number): boolean {
  return accuracy < lowestReliable;
}

/**
 * Whether the compass's zero is the top of the screen. The Android module
 * follows the screen as it turns. iOS measures from the top of a device held
 * upright, and expo-location does not say otherwise: a window on its side, or
 * an iPhone app upright on an iPad held sideways, would be a quarter turn off
 * with nothing to show it.
 */
export function compassFollowsScreen(device: {
  os: 'ios' | 'android';
  isPad: boolean;
  width: number;
  height: number;
}): boolean {
  return device.os === 'android' || (!device.isPad && device.width <= device.height);
}
