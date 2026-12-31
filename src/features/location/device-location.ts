import { getCalendars } from 'expo-localization';
import * as Location from 'expo-location';

import type { UserLocation } from '@/state/settings-types';

import { locationAtPosition } from './place';

/**
 * - denied: the user said no, and the app may ask again.
 * - blocked: the system will not show the prompt again; only system settings can allow it.
 * - servicesOff: permission is granted but location is switched off on the phone.
 * - unavailable: permission is granted but no position could be read.
 */
export type DeviceLocationFailure = 'denied' | 'blocked' | 'servicesOff' | 'unavailable';

export type DeviceLocationResult =
  { ok: true; location: UserLocation } | { ok: false; reason: DeviceLocationFailure };

/** The device's IANA time zone, used until a location supplies its own. */
export function deviceTimeZone(): string {
  return getCalendars()[0]?.timeZone ?? 'UTC';
}

async function servicesAreOff(): Promise<boolean> {
  try {
    return !(await Location.hasServicesEnabledAsync());
  } catch (error) {
    console.warn('The location services could not be checked', error);
    return false;
  }
}

/**
 * Reads the device position through the fused location provider and names it
 * after the nearest bundled city. No address lookup is made: nothing about the
 * position leaves the phone. Without a view of the sky it can take half a minute.
 */
export async function getDeviceLocation(): Promise<DeviceLocationResult> {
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
      location: locationAtPosition(
        position.coords.latitude,
        position.coords.longitude,
        deviceTimeZone(),
      ),
    };
  } catch (error) {
    console.warn('Device location failed', error);
    return { ok: false, reason: (await servicesAreOff()) ? 'servicesOff' : 'unavailable' };
  }
}

/** Whether what stopped a lookup is gone, after a visit to the system settings. */
export async function failureIsOver(reason: DeviceLocationFailure): Promise<boolean> {
  if (reason === 'unavailable') return false;
  if (reason === 'servicesOff') return !(await servicesAreOff());
  try {
    return (await Location.getForegroundPermissionsAsync()).granted;
  } catch (error) {
    console.warn('The location permission could not be read', error);
    return false;
  }
}
