import { useRef, type PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

/** How far a finger travels sideways, in points, before its touch is a swipe. */
export const SWIPE_SLOP = 10;

/** A touch that went further sideways than the slop, and further sideways than up or down. */
export function isSwipe(dx: number, dy: number): boolean {
  return Math.abs(dx) > SWIPE_SLOP && Math.abs(dx) > Math.abs(dy);
}

/**
 * Wraps a tab's page so that a swipe between tabs never presses what is under
 * the finger.
 *
 * The pager cancels a press only once it has told JS that it is dragging. A
 * quick flick on a busy phone can arrive as one movement and a lift, before
 * that message, and the row under the finger would open. Here the page itself
 * takes the touch as soon as it moves sideways, which ends the press. It does
 * not block the native side, so the pager keeps the drag.
 */
export function SwipeTapGuard({ children }: PropsWithChildren) {
  const start = useRef({ x: 0, y: 0 });
  return (
    <View
      style={styles.fill}
      onStartShouldSetResponderCapture={(e) => {
        start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
        return false;
      }}
      onMoveShouldSetResponderCapture={(e) =>
        isSwipe(e.nativeEvent.pageX - start.current.x, e.nativeEvent.pageY - start.current.y)
      }
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
