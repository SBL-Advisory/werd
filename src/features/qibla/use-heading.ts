import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { useSettings } from '@/state/settings-store';

import { needsCalibration, smoothHeading } from './domain/compass';
import { decimalYear, magneticDeclination } from './domain/declination';
import { normalizeDegrees, signedDegrees } from './domain/qibla';

/**
 * - checking: reading the permission
 * - askable: location access not given yet (Android only runs the compass with it)
 * - blocked: refused for good; only system settings can allow it
 * - unavailable: no reading yet after a few seconds, or the compass failed. Android
 *   only sends a reading once the heading moves about 2 degrees from north, so a
 *   phone lying still near north is quiet too: the screen asks for a small turn
 * - live: readings arrive
 */
export type HeadingStatus = 'checking' | 'askable' | 'blocked' | 'unavailable' | 'live';

/** Milliseconds to wait for a first reading before saying there is no compass. */
const FIRST_READING_TIMEOUT_MS = 4000;
/** How often the shown heading eases toward the latest reading. */
const EASE_INTERVAL_MS = 40;
/** Closer than this, the shown heading snaps to the reading and easing stops. */
const SETTLED_DEGREES = 0.3;

/**
 * The phone's heading from true north while the screen is in view. The
 * magnetic heading is corrected with the declination at the saved location,
 * from the bundled World Magnetic Model, so a city chosen by hand works too.
 */
export function useHeading() {
  const location = useSettings((s) => s.location);
  const [status, setStatus] = useState<HeadingStatus>('checking');
  const [heading, setHeading] = useState<number | null>(null);
  const [calibrate, setCalibrate] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // The latest reading, and the heading on screen easing toward it. Readings
  // only arrive when the heading moves by about 2 degrees, so a phone held
  // still sends none: easing on a timer, not per reading, always arrives.
  const target = useRef<number | null>(null);
  const shown = useRef<number | null>(null);

  const declination = useMemo(
    () =>
      location
        ? magneticDeclination(location.latitude, location.longitude, decimalYear(new Date()))
        : 0,
    [location],
  );

  useFocusEffect(
    useCallback(() => {
      let subscription: Location.LocationSubscription | null = null;
      let timer: ReturnType<typeof setTimeout> | null = null;
      let ease: ReturnType<typeof setInterval> | null = null;
      let active = true;
      target.current = null;
      shown.current = null;
      setStatus('checking');
      setHeading(null);
      setCalibrate(false);
      // Runs only while the shown heading is still moving toward the reading.
      const startEasing = () => {
        if (ease) return;
        ease = setInterval(() => {
          const goal = target.current;
          if (goal === null || shown.current === goal) {
            if (ease) clearInterval(ease);
            ease = null;
            return;
          }
          const next = smoothHeading(shown.current, goal);
          shown.current = Math.abs(signedDegrees(goal - next)) < SETTLED_DEGREES ? goal : next;
          setHeading(shown.current);
        }, EASE_INTERVAL_MS);
      };

      (async () => {
        const permission = await Location.getForegroundPermissionsAsync();
        if (!active) return;
        if (permission.status !== Location.PermissionStatus.GRANTED) {
          setStatus(permission.canAskAgain ? 'askable' : 'blocked');
          return;
        }
        timer = setTimeout(() => {
          if (active && target.current === null) setStatus('unavailable');
        }, FIRST_READING_TIMEOUT_MS);
        subscription = await Location.watchHeadingAsync(
          (reading) => {
            if (!active || reading.magHeading < 0) return;
            target.current = normalizeDegrees(reading.magHeading + declination);
            setCalibrate(needsCalibration(reading.accuracy));
            setStatus('live');
            startEasing();
          },
          () => {
            if (active) setStatus('unavailable');
          },
        );
        if (!active) subscription.remove();
      })().catch((error: unknown) => {
        console.warn('Compass could not start', error);
        if (active) setStatus('unavailable');
      });

      return () => {
        active = false;
        if (ease) clearInterval(ease);
        if (timer) clearTimeout(timer);
        subscription?.remove();
        // The tab stays mounted and slides back in before it has focus again:
        // it must not show the last reading as if it were live.
        setStatus('checking');
        setHeading(null);
        setCalibrate(false);
      };
      // attempt restarts the compass after location access is given.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [declination, attempt]),
  );

  // Coming back from system settings with access given: start again.
  const statusRef = useRef(status);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);
  useFocusEffect(
    useCallback(() => {
      const subscription = AppState.addEventListener('change', (state) => {
        const now = statusRef.current;
        if (state === 'active' && (now === 'askable' || now === 'blocked')) {
          setAttempt((n) => n + 1);
        }
      });
      return () => subscription.remove();
    }, []),
  );

  const allow = useCallback(async () => {
    const result = await Location.requestForegroundPermissionsAsync();
    if (result.status === Location.PermissionStatus.GRANTED) setAttempt((n) => n + 1);
    else setStatus(result.canAskAgain ? 'askable' : 'blocked');
  }, []);

  const openSettings = useCallback(() => {
    Linking.openSettings().catch((error: unknown) => console.warn(error));
  }, []);

  return { status, heading, calibrate, declination, allow, openSettings };
}
