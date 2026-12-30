import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** An accessibility setting of the phone: off until it is read, then kept up to date. */
export function useAccessibilitySetting(
  read: () => Promise<boolean>,
  event: 'reduceMotionChanged' | 'screenReaderChanged',
): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let active = true;
    read()
      .then((value) => {
        if (active) setOn(value);
      })
      .catch((error: unknown) =>
        console.warn('An accessibility setting could not be read', event, error),
      );
    const subscription = AccessibilityInfo.addEventListener(event, setOn);
    return () => {
      active = false;
      subscription.remove();
    };
  }, [read, event]);
  return on;
}
