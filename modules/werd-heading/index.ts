import { NativeModule, requireOptionalNativeModule } from 'expo';

export type HeadingReading = {
  /** Where the top of the screen points, in degrees clockwise from magnetic north. */
  heading: number;
  /** The magnetometer's own status, from 0 (unreliable) to 3 (high). */
  accuracy: number;
};

declare class WerdHeadingModule extends NativeModule<{
  onHeading(reading: HeadingReading): void;
}> {}

/**
 * The compass on Android. The sensors run only while there is a listener and
 * the app is in front. A phone without a compass sends nothing. Null where the
 * native module is missing: iOS, Expo Go and tests.
 */
export const WerdHeading = requireOptionalNativeModule<WerdHeadingModule>('WerdHeading');
