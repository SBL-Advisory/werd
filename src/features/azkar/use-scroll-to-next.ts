import { useCallback, useEffect, useRef } from 'react';
import type { FlatList } from 'react-native';

import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useScreenReader } from '@/hooks/use-screen-reader';
import { space } from '@/theme/theme';

import type { Zikr } from './domain/schema';

/** Long enough to see the last bead land and the counter say it is done. */
export const DONE_PAUSE = 450;

/**
 * Taps that follow each other faster than this are one run. After the list has
 * moved on, the run still belongs to the zikr it finished, for as long as
 * IN_PLACE at most.
 */
export const RUN_GAP = 1000;

/** The next zikr has stood in its place long enough to be seen: a tap on it is meant for it. */
export const IN_PLACE = 1500;

/** The time a slide takes at most. The phone does not say when it ends. */
export const SLIDE = 400;

/** From one stretch to the next on the way to a card that is not laid out yet. */
const STRETCH = 50;

/** The zikr just finished: when it was last tapped, and what the list has moved on to since. */
type Finished = { id: string; tappedAt: number; next: { id: string; since: number } | null };

/**
 * Brings the zikr after a finished one to the top of the list, once the taps
 * on the finished one have stopped. Anything else the reader does in the
 * meantime cancels it, so the list never moves against the reader's finger.
 * `onMove` is told the index of the zikr that is brought up.
 */
export function useScrollToNext(items: Zikr[], onMove: (index: number) => void) {
  const list = useRef<FlatList<Zikr>>(null);
  const reduce = useReduceMotion();
  // A screen reader looks for its place again at every step of a slide.
  const screenReader = useScreenReader();
  const animated = !reduce && !screenReader;
  // The list can change during the pause, such as when a favorite is removed.
  const latest = useRef({ items, onMove, animated });
  useEffect(() => {
    latest.current = { items, onMove, animated };
  }, [items, onMove, animated]);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const finished = useRef<Finished | null>(null);
  /** When the last slide is over. */
  const still = useRef(0);
  /** Scrolls to a card. False when it is not laid out yet, see `onScrollToIndexFailed`. */
  const reached = useRef(true);
  const scrollTo = useCallback((index: number, slides: boolean) => {
    reached.current = true;
    still.current = Date.now() + (slides ? SLIDE : 0);
    list.current?.scrollToIndex({ index, viewOffset: space.md, animated: slides });
    return reached.current;
  }, []);

  /** The zikr whose count was taken back, until the list stands at it. */
  const wanted = useRef<string | null>(null);
  const way = useRef<ReturnType<typeof setTimeout>>(undefined);

  /** Holds the list where it is while a finger is on it. */
  const hold = useCallback(() => {
    clearTimeout(timer.current);
    clearTimeout(way.current);
    wanted.current = null;
  }, []);

  const moveSoon = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(function move() {
      const from = finished.current;
      const { items: now, onMove: moved, animated: slides } = latest.current;
      const index = now.findIndex((item) => item.id === from?.id) + 1;
      const next = now[index];
      if (!from || index === 0 || !next) return;
      if (scrollTo(index, slides)) {
        from.next = { id: next.id, since: still.current };
        moved(index);
      } else {
        // The next card is not laid out yet.
        timer.current = setTimeout(move, DONE_PAUSE);
      }
    }, DONE_PAUSE);
  }, [scrollTo]);

  const goToWanted = useCallback(
    function go(slides: boolean) {
      clearTimeout(way.current);
      const index = latest.current.items.findIndex((item) => item.id === wanted.current);
      if (index < 0 || scrollTo(index, slides)) wanted.current = null;
      else way.current = setTimeout(() => go(false), STRETCH);
    },
    [scrollTo],
  );

  /** The count that finishes this zikr was made. */
  const finish = useCallback(
    (id: string) => {
      finished.current = { id, tappedAt: Date.now(), next: null };
      moveSoon();
    },
    [moveSoon],
  );

  /** The reader does something else: the list stays, and every tap counts again. */
  const stay = useCallback(() => {
    hold();
    finished.current = null;
  }, [hold]);
  useEffect(() => stay, [stay]);

  /**
   * Whether a tap on this zikr still belongs to the one just finished: on its
   * own counter, or on the card the list has brought under the finger. Such a
   * tap does nothing. That ends at a pause, or once the next zikr has been in
   * its place for a while.
   */
  const isExtraTap = useCallback(
    (id: string) => {
      const last = finished.current;
      if (!last || (id !== last.id && id !== last.next?.id)) return false;
      const now = Date.now();
      if (now - last.tappedAt >= RUN_GAP || (last.next && now - last.next.since >= IN_PLACE)) {
        finished.current = null;
        return false;
      }
      last.tappedAt = now;
      if (!last.next) moveSoon();
      return true;
    },
    [moveSoon],
  );

  /** The same for a finger coming down anywhere on the card, once the list has moved. */
  const isExtraTouch = useCallback(
    (id: string) => !!finished.current?.next && isExtraTap(id),
    [isExtraTap],
  );

  /**
   * The list knows no place for a card that was never laid out. On the way to
   * one it goes to the end of the last card it knows (a card can be longer than
   * what is laid out ahead), where it lays out the cards that follow.
   */
  const onScrollToIndexFailed = useCallback(
    ({ highestMeasuredFrameIndex: last }: { highestMeasuredFrameIndex: number }) => {
      reached.current = false;
      if (wanted.current !== null && last >= 0) {
        list.current?.scrollToIndex({ index: last, viewPosition: 1, animated: false });
      }
    },
    [],
  );

  /** The count of this zikr was taken back: goes there, unless its counter is `inView`. */
  const show = useCallback(
    (id: string, inView: () => boolean) => {
      const moving = wanted.current !== null || Date.now() < still.current;
      stay();
      if (!moving && inView()) return;
      wanted.current = id;
      goToWanted(latest.current.animated);
    },
    [stay, goToWanted],
  );

  return {
    finish,
    stay,
    hold,
    isExtraTap,
    isExtraTouch,
    show,
    /** For the list itself. */
    scrolling: { ref: list, onScrollBeginDrag: stay, onScrollToIndexFailed },
  };
}
