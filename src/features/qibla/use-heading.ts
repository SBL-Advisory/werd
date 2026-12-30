import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { watchCompass } from './compass-source';
import { LOWEST_RELIABLE_ACCURACY, needsCalibration, smoothHeading } from './domain/compass';
import { normalizeDegrees, signedDegrees } from './domain/qibla';

/**
 * - checking: waiting for the first reading
 * - unavailable: no reading after a few seconds, or the compass failed. Another
 *   try follows a failure, so a reading can still come
 * - live: readings arrive
 */
export type HeadingStatus = 'checking' | 'unavailable' | 'live';

/** Milliseconds to wait for a first reading before saying there is no compass. */
const FIRST_READING_TIMEOUT_MS = 4000;
/** iOS ends the compass at a strong magnetic disturbance. Time to wait before starting it again. */
export const RESTART_MS = 3000;
/** How often the shown heading eases toward the latest reading. */
const EASE_INTERVAL_MS = 40;
/** Closer than this, the shown heading snaps to the reading and easing stops. */
const SETTLED_DEGREES = 0.3;

/**
 * The direction the top of the screen points to, from magnetic north, while
 * the tab is in view and `enabled`. `run` starts the compass again when it changes.
 */
export function useHeading(enabled: boolean, run: number) {
  const [status, setStatus] = useState<HeadingStatus>('checking');
  const [heading, setHeading] = useState<number | null>(null);
  const [calibrate, setCalibrate] = useState(false);
  // The latest reading, and the heading on screen easing toward it. Readings
  // only arrive when the heading moves by about 2 degrees, so a phone held
  // still sends none: easing on a timer, not per reading, always arrives.
  const target = useRef<number | null>(null);
  const shown = useRef<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      let ease: ReturnType<typeof setInterval> | null = null;
      let restart: ReturnType<typeof setTimeout> | null = null;
      let stop = () => {};

      const forget = (next: HeadingStatus) => {
        if (ease) clearInterval(ease);
        ease = null;
        target.current = null;
        shown.current = null;
        setStatus(next);
        setHeading(null);
        setCalibrate(false);
      };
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
      const lowestReliable = LOWEST_RELIABLE_ACCURACY[Platform.OS === 'ios' ? 'ios' : 'android'];
      const start = () => {
        stop = watchCompass(
          (reading) => {
            target.current = normalizeDegrees(reading.heading);
            setCalibrate(needsCalibration(reading.accuracy, lowestReliable));
            setStatus('live');
            startEasing();
          },
          () => {
            stop();
            forget('unavailable');
            if (restart) clearTimeout(restart);
            restart = setTimeout(start, RESTART_MS);
          },
        );
      };

      start();
      const timer = setTimeout(() => {
        if (target.current === null) setStatus('unavailable');
      }, FIRST_READING_TIMEOUT_MS);

      return () => {
        stop();
        clearTimeout(timer);
        if (restart) clearTimeout(restart);
        // The tab stays mounted and slides back in before it has focus again:
        // it must not show the last reading as if it were live.
        forget('checking');
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- run only starts it again
    }, [enabled, run]),
  );

  return { status, heading, calibrate };
}
