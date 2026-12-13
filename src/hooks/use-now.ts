import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * The current time, refreshed at each boundary of the interval (each whole
 * minute by default) and whenever the app returns to the foreground. Prayer
 * times fall on whole minutes and the countdown shows minutes, so a minute
 * tick changes the screen exactly when it should and costs nothing in between.
 * Everything is computed from the clock itself, so a late tick does no harm.
 */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => setNow(new Date());
    const schedule = () => {
      timer = setTimeout(
        () => {
          tick();
          schedule();
        },
        intervalMs - (Date.now() % intervalMs),
      );
    };
    schedule();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [intervalMs]);
  return now;
}
