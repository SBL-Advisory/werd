import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';

import { betterPosition, positionAt, type PhonePosition } from './domain/origin';

/** Milliseconds to wait for a good position before saying that there is none. */
export const POSITION_TIMEOUT_MS = 20_000;
/** iOS first gives the last position it knows, however old. Older than this is not where the phone is. */
const MAX_AGE_MS = 30_000;
/** How often the last position is weighed again. */
export const WEIGH_MS = 5000;

/**
 * Where the phone is, while the tab is in view and `enabled`. It is only held
 * here: nothing is saved, and leaving the tab forgets it. It keeps reading
 * after `overdue`, so a good position can still come.
 */
export function usePhonePosition(enabled: boolean, run: number) {
  const [position, setPosition] = useState<PhonePosition | null>(null);
  const [overdue, setOverdue] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      let active = true;
      let subscription: Location.LocationSubscription | null = null;
      const timer = setTimeout(() => setOverdue(true), POSITION_TIMEOUT_MS);
      let best: PhonePosition | null = null;
      const show = () => setPosition(best && positionAt(best, Date.now()));
      const receive = ({ coords, timestamp }: Location.LocationObject) => {
        const now = Date.now();
        // Android has just measured it, and its time comes from the satellites,
        // which the phone's clock may not agree with.
        const at = Platform.OS === 'ios' ? Math.min(timestamp, now) : now;
        if (!active || now - at > MAX_AGE_MS) return;
        const { latitude, longitude, accuracy } = coords;
        best = betterPosition(best, { latitude, longitude, accuracy, at });
        show();
      };
      // Android sends a position every two seconds, moving or not. iOS may stop
      // while the phone lies still, so it is asked: a silence then means that
      // the position is lost.
      let asking = false;
      const ask = () => {
        if (Platform.OS !== 'ios' || asking || !best || Date.now() - best.at < WEIGH_MS / 2) return;
        asking = true;
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest })
          // Without an answer the last position goes on aging.
          .then(receive, () => {})
          .finally(() => (asking = false));
      };
      const weighing = setInterval(() => {
        show();
        ask();
      }, WEIGH_MS);
      const failed = (reason: unknown) => {
        console.warn('The position could not be read', reason);
        if (active) setOverdue(true);
      };

      Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Highest,
          // Also while the phone lies still: its accuracy gets better with time.
          distanceInterval: 0,
          timeInterval: 2000,
          mayShowUserSettingsDialog: false,
        },
        receive,
        failed,
      )
        .then((started) => {
          if (active) subscription = started;
          else started.remove();
        })
        .catch(failed);

      return () => {
        active = false;
        clearTimeout(timer);
        clearInterval(weighing);
        subscription?.remove();
        setPosition(null);
        setOverdue(false);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- run and attempt only start it again
    }, [enabled, run, attempt]),
  );

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { position, overdue, retry };
}
