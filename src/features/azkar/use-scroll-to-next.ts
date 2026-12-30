import { useCallback, useEffect, useRef } from 'react';
import type { FlatList } from 'react-native';

import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { space } from '@/theme/theme';

import type { Zikr } from './domain/schema';

/** Long enough to see the last bead land and the counter say it is done. */
export const DONE_PAUSE = 450;

/**
 * Brings the zikr after a finished one to the top of the list. A drag in the
 * meantime cancels it, so the list never moves against the reader's finger.
 */
export function useScrollToNext(items: Zikr[]) {
  const list = useRef<FlatList<Zikr>>(null);
  const reduce = useReduceMotion();
  // The list can change during the pause, such as when a favorite is removed.
  const latest = useRef(items);
  useEffect(() => {
    latest.current = items;
  }, [items]);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cancel = useCallback(() => clearTimeout(timer.current), []);
  useEffect(() => cancel, [cancel]);

  const scrollPast = useCallback(
    (id: string) => {
      cancel();
      timer.current = setTimeout(() => {
        const index = latest.current.findIndex((item) => item.id === id);
        if (index < 0 || index + 1 >= latest.current.length) return;
        list.current?.scrollToIndex({
          index: index + 1,
          viewOffset: space.md,
          animated: !reduce,
        });
      }, DONE_PAUSE);
    },
    [cancel, reduce],
  );

  /** The next card is not laid out yet: tries again after another pause. */
  const onScrollToIndexFailed = useCallback(
    ({ index }: { index: number }) => {
      const finished = latest.current[index - 1];
      if (finished) scrollPast(finished.id);
    },
    [scrollPast],
  );

  return { list, scrollPast, onScrollBeginDrag: cancel, onScrollToIndexFailed };
}
