import { useEffect, useRef, type ComponentRef } from 'react';
import type { ScrollView, View } from 'react-native';

import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { space } from '@/theme/theme';

/**
 * Shows a part of a page each time `shown` changes to something else. For what a
 * press brings up further down, which a small phone would keep below the edge of
 * the screen. A part that is in view already stays where it is. Otherwise the page
 * scrolls to its end, or to its top when it is taller than the screen. The part has
 * to be directly on the page.
 */
export function useReveal(shown: string | null) {
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  const part = useRef<ComponentRef<typeof View>>(null);
  const reduce = useReduceMotion();
  const animated = useRef(true);
  useEffect(() => {
    animated.current = !reduce;
  }, [reduce]);

  useEffect(() => {
    if (shown === null) return;
    part.current?.measure((_x, y, _width, height, _partX, partTop) =>
      page.current?.measure((_left, _top, _pageWidth, room, _pageX, pageTop) => {
        // How far down the page is now: where the part lies on it, less where it is on screen.
        const offset = y - (partTop - pageTop);
        if (y >= offset && y + height <= offset + room) return;
        const target = Math.max(0, Math.min(y, y + height + space.lg - room));
        page.current?.scrollTo({ y: target, animated: animated.current });
      }),
    );
  }, [shown]);

  return { page, part };
}
