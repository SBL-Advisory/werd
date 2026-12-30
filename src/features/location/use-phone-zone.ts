import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { useSettings } from '@/state/settings-store';

import { deviceTimeZone } from './device-location';
import { hasLeftKeptZone, isPlaceInDoubt, phoneZoneToRemember, zoneToAskAbout } from './phone-zone';

/**
 * The phone's time zone, read again each minute and on every return to the app:
 * Android does not tell the app when only the zone changes.
 */
export function usePhoneTimeZone(): string {
  const [zone, setZone] = useState(deviceTimeZone);
  useEffect(() => {
    const read = () => setZone(deviceTimeZone());
    const timer = setInterval(read, 60_000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') read();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  return zone;
}

/**
 * The phone's new time zone while it is not known whether the saved place still
 * holds, or null. See `zoneToAskAbout`.
 */
export function useZoneToAskAbout(): string | null {
  const phoneZone = usePhoneTimeZone();
  const location = useSettings((s) => s.location);
  const kept = useSettings((s) => s.keptInZone);
  const nearby = useSettings((s) => s.keptNearbyZones);
  return useMemo(
    () => (location ? zoneToAskAbout(location, phoneZone, kept, nearby) : null),
    [location, phoneZone, kept, nearby],
  );
}

/** Whether the user may be away from the saved place, asked about it or not. See `isPlaceInDoubt`. */
export function useIsPlaceInDoubt(): boolean {
  const phoneZone = usePhoneTimeZone();
  const location = useSettings((s) => s.location);
  return useMemo(
    () => location !== null && isPlaceInDoubt(location, phoneZone),
    [location, phoneZone],
  );
}

/**
 * Remembers the phone's zone once it is on the saved place's own, and forgets
 * that the place was kept once the phone leaves the zone where the user said so.
 * Mounted once, at the root.
 */
export function usePhoneZoneMemory(): void {
  const phoneZone = usePhoneTimeZone();
  const location = useSettings((s) => s.location);
  const kept = useSettings((s) => s.keptInZone);
  const rememberPhoneZone = useSettings((s) => s.rememberPhoneZone);
  const setSetting = useSettings((s) => s.setSetting);
  useEffect(() => {
    // Read again: the zone in the state can be a minute behind the one just answered for.
    const now = deviceTimeZone();
    const zone = location && phoneZoneToRemember(location, now);
    const saves = [
      zone ? rememberPhoneZone(zone) : null,
      kept !== null && hasLeftKeptZone(kept, now) ? setSetting('keptInZone', null) : null,
    ];
    Promise.all(saves).catch((error: unknown) =>
      console.warn("The phone's time zone could not be saved", error),
    );
  }, [location, phoneZone, kept, rememberPhoneZone, setSetting]);
}
