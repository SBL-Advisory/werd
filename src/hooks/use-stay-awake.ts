import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useId, useRef } from 'react';

import { useAppReturns } from './use-app-returns';

/** Longer than the longest zikr takes to recite; after it, a phone put down goes dark as usual. */
export const AWAKE_MS = 5 * 60_000;

/**
 * Keeps the screen on while the screen it is used in is in view, until some
 * minutes have passed without a touch. Returns what to call at each touch.
 */
export function useStayAwake(): () => void {
  const tag = useId();
  const focused = useIsFocused();
  const returns = useAppReturns();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const awake = useRef(false);
  const inView = useRef(false);

  const release = useCallback(() => {
    clearTimeout(timer.current);
    if (!awake.current) return;
    awake.current = false;
    deactivateKeepAwake(tag).catch(failed);
  }, [tag]);

  const touch = useCallback(() => {
    // A touch can still arrive while another screen comes up over this one.
    if (!inView.current) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(release, AWAKE_MS);
    if (awake.current) return;
    awake.current = true;
    activateKeepAwakeAsync(tag).catch(failed);
  }, [tag, release]);

  // Coming back to the app is a touch too: the time may have run out meanwhile.
  useEffect(() => {
    inView.current = focused;
    if (focused) touch();
    else release();
  }, [focused, returns, touch, release]);
  useEffect(
    () => () => {
      inView.current = false;
      release();
    },
    [release],
  );

  return touch;
}

/** The screen goes dark as the phone is set to, which stops nothing. */
function failed(error: unknown): void {
  console.warn('The screen could not be kept on', error);
}
