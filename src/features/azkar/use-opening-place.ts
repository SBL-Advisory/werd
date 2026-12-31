import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { FlatList } from 'react-native';

import { space } from '@/theme/theme';

import type { Progress } from './domain/lists';
import type { Zikr } from './domain/schema';
import { targetCount } from './domain/text';

/** The cards drawn at first below the place the list opens at. */
const FIRST_CARDS = 4;

/** The list is shown by then, wherever it is. It takes a few frames. */
export const PLACE_LIMIT = 2000;

/** The first zikr not finished, or 0 when none or all of them are. */
export function firstLeft(items: Zikr[], counts: Progress): number {
  return Math.max(
    0,
    items.findIndex((item) => (counts[item.id] ?? 0) < targetCount(item)),
  );
}

/**
 * Opens a half-read list at the first zikr left. Cards differ too much in
 * height to guess where that is, and a wrong guess would show later, as a jump
 * on the way back up. So every card down to it is drawn at once, and the list
 * stays unseen until they are measured and it stands there. That takes a
 * moment, so the screen itself opens first: `ready` says when to draw the list.
 */
export function useOpeningPlace(
  list: RefObject<FlatList<Zikr> | null>,
  items: Zikr[],
  counts: Progress,
) {
  const [start] = useState(() => firstLeft(items, counts));
  const [placed, setPlaced] = useState(start === 0);
  const [ready, setReady] = useState(placed);
  const measured = useRef(true);
  const frame = useRef(0);

  useEffect(() => {
    if (ready) return;
    const soon = setTimeout(() => setReady(true), 0);
    return () => clearTimeout(soon);
  }, [ready]);

  useEffect(() => {
    if (placed || !ready) return;
    const limit = setTimeout(() => setPlaced(true), PLACE_LIMIT);
    return () => {
      clearTimeout(limit);
      cancelAnimationFrame(frame.current);
    };
  }, [placed, ready]);

  /** Tried at every frame until the card is measured. */
  const place = useCallback(() => {
    if (placed) return;
    const attempt = () => {
      measured.current = true;
      list.current?.scrollToIndex({ index: start, viewOffset: space.md, animated: false });
      // Seen a frame later, when the scroll above was carried out.
      const next = measured.current ? () => setPlaced(true) : attempt;
      frame.current = requestAnimationFrame(next);
    };
    cancelAnimationFrame(frame.current);
    attempt();
  }, [placed, list, start]);

  /** The card is not measured yet. */
  const notMeasured = useCallback(() => {
    measured.current = false;
  }, []);

  return {
    ready,
    placed,
    notMeasured,
    onContentSizeChange: place,
    initialNumToRender: start + FIRST_CARDS,
  };
}
