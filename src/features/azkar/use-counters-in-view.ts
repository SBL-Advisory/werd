import { useCallback, useRef, useState } from 'react';
import type { HostInstance } from 'react-native';

/** Says whether a zikr's counter can be seen whole. */
export function useCountersInView() {
  /** The view the list is seen through. */
  const area = useRef<HostInstance>(null);
  // Only the counters drawn now.
  const [counters] = useState(() => new Map<string, HostInstance>());

  const counterDrawn = useCallback(
    (id: string, counter: HostInstance | null) => {
      if (counter) counters.set(id, counter);
      else counters.delete(id);
    },
    [counters],
  );

  const isInView = useCallback(
    (id: string) => {
      const counter = counters.get(id)?.getBoundingClientRect();
      const seen = area.current?.getBoundingClientRect();
      if (!counter || !seen) return false;
      // Places on the screen are rounded to its pixels.
      return counter.top >= seen.top - 1 && counter.bottom <= seen.bottom + 1;
    },
    [counters],
  );

  return { area, counterDrawn, isInView };
}
