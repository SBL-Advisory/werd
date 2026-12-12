import { getCalendars } from 'expo-localization';
import * as Location from 'expo-location';

import type { UserLocation } from '@/state/settings-types';

/**
 * - denied: the user said no, and the app may ask again.
 * - blocked: the system will not show the prompt again; only system settings can allow it.
 * - unavailable: permission is granted but no position could be read.
 */
export type DeviceLocationFailure = 'denied' | 'blocked' | 'unavailable';

export type DeviceLocationResult =
  { ok: true; location: UserLocation } | { ok: false; reason: DeviceLocationFailure };

/** The device's IANA time zone, used until a location supplies its own. */
export function deviceTimeZone(): string {
  return getCalendars()[0]?.timeZone ?? 'UTC';
}

/**
 * Reads the device position through the fused location provider. No
 * address lookup is made: nothing about the position leaves the phone.
 */
export async function getDeviceLocation(displayName: string): Promise<DeviceLocationResult> {
  try {
    const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
    if (status !== Location.PermissionStatus.GRANTED) {
      return { ok: false, reason: canAskAgain ? 'denied' : 'blocked' };
    }
    const position = await Location.getCurrentPositionAsync({
      // High accuracy lets the fused provider use GPS alone, so a phone with
      // network location switched off still gets a fix. The user is never asked
      // to turn on Google's network-based location service.
      accuracy: Location.Accuracy.High,
      mayShowUserSettingsDialog: false,
    });
    return {
      ok: true,
      location: {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        displayName,
        timeZone: deviceTimeZone(),
        source: 'device',
      },
    };
  } catch (error) {
    console.warn('Device location failed', error);
    return { ok: false, reason: 'unavailable' };
  }
}
