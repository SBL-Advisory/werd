import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking } from 'react-native';

/**
 * - checking: reading the permission
 * - askable: not given yet
 * - blocked: refused for good; only system settings can allow it
 */
export type LocationAccess = 'checking' | 'askable' | 'blocked' | 'granted';

const accessOf = (permission: Location.LocationPermissionResponse): LocationAccess => {
  if (permission.status === Location.PermissionStatus.GRANTED) return 'granted';
  return permission.canAskAgain ? 'askable' : 'blocked';
};

/**
 * The location permission, read when the tab comes into view and again when
 * `run` changes, but only when it is `needed`. Reading it asks nothing.
 */
export function useLocationAccess(needed: boolean, run: number) {
  const [access, setAccess] = useState<LocationAccess>('checking');

  useFocusEffect(
    useCallback(() => {
      if (!needed) return;
      let active = true;
      Location.getForegroundPermissionsAsync()
        .then((permission) => {
          if (active) setAccess(accessOf(permission));
        })
        .catch((error: unknown) => {
          console.warn('The location permission could not be read', error);
          if (active) setAccess('askable');
        });
      return () => {
        active = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- run only reads it again
    }, [needed, run]),
  );

  const allow = useCallback(async () => {
    try {
      setAccess(accessOf(await Location.requestForegroundPermissionsAsync()));
    } catch (error) {
      console.warn('The location permission could not be asked for', error);
    }
  }, []);

  const openSettings = useCallback(() => {
    Linking.openSettings().catch((error: unknown) => console.warn(error));
  }, []);

  return { access, allow, openSettings };
}
