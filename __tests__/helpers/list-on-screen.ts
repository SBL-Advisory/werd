import { act, screen } from '@testing-library/react-native';
import { StyleSheet, VirtualizedList } from 'react-native';

import { placesOnScreen } from './places-on-screen';

type Node = ReturnType<typeof screen.container.queryAll>[number];

const PADDING = 16;
const GAP = 12;
/** The counter ends this far above the end of its card, over the card's buttons. */
const UNDER_COUNTER = 80;
const COUNTER = 110;

/**
 * Lays out the one list on the screen as a phone would, which Jest does not:
 * every row gets the height given for it, the list is told, and it is moved
 * where it asks to be scrolled to, no further than its content goes.
 */
export function listOnScreen({
  height,
  header,
  rowHeight,
}: {
  /** The height of the window the list is seen through. */
  height: number;
  header: number;
  /** By number, from 1. */
  rowHeight(number: number): number;
}) {
  let offset = 0;
  let content = 0;
  let tops = new Map<number, number>();
  /** Every offset the list was moved to. */
  const moves: { offset: number; animated: boolean }[] = [];

  const scroller = () => screen.container.queryAll((node) => node.type === 'RCTScrollView')[0]!;
  const isNode = (child: Node | string): child is Node => typeof child !== 'string';
  const numberOf = (row: Node) => {
    const heading = row.queryAll((node) => node.props.accessibilityRole === 'header')[0];
    return Number(/\d+/.exec(String(heading?.props.accessibilityLabel))?.[0]);
  };
  const scrollEvent = () => ({
    timeStamp: Date.now(),
    nativeEvent: {
      contentOffset: { x: 0, y: offset },
      contentSize: { width: 360, height: content },
      layoutMeasurement: { width: 360, height },
      zoomScale: 1,
    },
  });
  const scrollTo = (to: number) => {
    offset = Math.max(0, Math.min(to, content - height));
    scroller().props.onScroll(scrollEvent());
  };

  jest
    .spyOn(VirtualizedList.prototype, 'scrollToOffset')
    .mockImplementation(
      ({ offset: to, animated }: { offset: number; animated?: boolean | null }) => {
        moves.push({ offset: to, animated: animated !== false });
        scrollTo(to);
      },
    );

  /** Where the counter of a zikr is on the screen. */
  const counterOf = (number: number) => {
    const bottom = tops.get(number)! - offset + rowHeight(number) - UNDER_COUNTER;
    return { top: bottom - COUNTER, bottom };
  };
  placesOnScreen((props) => {
    if (props.onTouchStart) return { top: 0, bottom: height };
    const row = scroller()
      .children.filter(isNode)[0]!
      .children.filter(isNode)
      .find((r) => r.queryAll((n) => !!props.onClick && n.props.onClick === props.onClick)[0]);
    return row && counterOf(numberOf(row));
  });

  /** One layout of what is drawn now. */
  const layOut = () => {
    const rows = scroller().children.filter(isNode)[0]!.children.filter(isNode);
    tops = new Map();
    let y = PADDING;
    rows.forEach((row, i) => {
      const { onLayout, style } = row.props;
      // The list can ask for less than nothing after its last row.
      const spacer = Math.max(0, Number(StyleSheet.flatten(style)?.height ?? 0));
      const own = !onLayout ? spacer : i === 0 ? header : rowHeight(numberOf(row));
      if (onLayout && i > 0) tops.set(numberOf(row), y);
      onLayout?.({ nativeEvent: { layout: { x: 0, y, width: 360, height: own } } });
      y += own + GAP;
    });
    content = y - GAP + PADDING;
    scroller().props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 360, height } } });
    scroller().props.onContentSizeChange(360, content);
  };

  return {
    moves,
    /** Lays out until nothing new is drawn. */
    async settle() {
      for (let i = 0; i < 8; i++) {
        await act(async () => layOut());
        await act(async () => jest.advanceTimersByTime(60));
      }
    },
    /** Scrolls as a finger does. */
    drag: (to: number) => act(async () => scrollTo(to)),
    offset: () => offset,
    /** The rows drawn, by number, with where their top is on the screen. */
    onScreen: () => new Map([...tops].map(([number, top]) => [number, top - offset])),
    /** Whether the whole counter of a zikr can be seen. */
    counterSeen(number: number) {
      if (!tops.has(number)) return false;
      const { top, bottom } = counterOf(number);
      return top >= 0 && bottom <= height;
    },
    seen: () => StyleSheet.flatten(scroller().props.style)?.opacity !== 0,
  };
}
