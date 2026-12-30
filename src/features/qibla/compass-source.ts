import * as Location from 'expo-location';
import { Platform } from 'react-native';

import { WerdHeading, type HeadingReading } from '../../../modules/werd-heading';

/**
 * Starts the phone's compass and returns what stops it. Readings are degrees
 * from magnetic north. `onFailed` means that this run is over.
 *
 * Android has its own module, which needs no permission. iOS reads the compass
 * through its location service, with location access.
 */
export function watchCompass(
  onReading: (reading: HeadingReading) => void,
  onFailed: () => void,
): () => void {
  if (Platform.OS === 'android') {
    const subscription = WerdHeading?.addListener('onHeading', onReading);
    return () => subscription?.remove();
  }

  let stopped = false;
  let subscription: Location.LocationSubscription | null = null;
  Location.watchHeadingAsync(
    ({ magHeading, accuracy }) => {
      // Negative is no heading.
      if (!stopped && magHeading >= 0) onReading({ heading: magHeading, accuracy });
    },
    () => {
      if (!stopped) onFailed();
    },
  )
    .then((started) => {
      if (stopped) started.remove();
      else subscription = started;
    })
    .catch((error: unknown) => {
      console.warn('Compass could not start', error);
      if (!stopped) onFailed();
    });
  return () => {
    stopped = true;
    subscription?.remove();
  };
}
