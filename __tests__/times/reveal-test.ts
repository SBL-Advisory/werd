import { renderHook } from '@testing-library/react-native';

import { useReveal } from '@/hooks/use-reveal';
import { space } from '@/theme/theme';

type Measured = (
  x: number,
  y: number,
  width: number,
  height: number,
  pageX: number,
  pageY: number,
) => void;
type Refs = ReturnType<typeof useReveal>;

/** Where the page begins on screen, how much of it is seen, and where the part begins on it. */
const PAGE_TOP = 60;
const ROOM = 500;
const PART_TOP = 400;

/** A page scrolled down by `offset`, with a part of this height on it. */
async function open(height: number, offset = 0) {
  const scrollTo = jest.fn();
  const { result, rerender } = await renderHook(
    ({ shown }: { shown: string | null }) => useReveal(shown),
    { initialProps: { shown: null as string | null } },
  );
  const { page, part } = result.current;
  page.current = {
    measure: (done: Measured) => done(0, 0, 320, ROOM, 0, PAGE_TOP),
    scrollTo,
  } as unknown as Refs['page']['current'];
  part.current = {
    measure: (done: Measured) => done(0, PART_TOP, 320, height, 0, PAGE_TOP + PART_TOP - offset),
  } as unknown as Refs['part']['current'];
  return { scrollTo, show: (shown: string | null) => rerender({ shown }) };
}

it('scrolls down to the end of a part that is cut off, once for each choice', async () => {
  const { scrollTo, show } = await open(250);
  expect(scrollTo).not.toHaveBeenCalled();
  await show('2026-03-15');
  expect(scrollTo).toHaveBeenCalledTimes(1);
  expect(scrollTo).toHaveBeenCalledWith({ y: 150 + space.lg, animated: true });
  await show('2026-03-15');
  expect(scrollTo).toHaveBeenCalledTimes(1);
  await show('2026-03-16');
  expect(scrollTo).toHaveBeenCalledTimes(2);
  await show(null);
  expect(scrollTo).toHaveBeenCalledTimes(2);
});

it('keeps the top of a part that is taller than the screen in view', async () => {
  const { scrollTo, show } = await open(900);
  await show('2026-03-15');
  expect(scrollTo).toHaveBeenCalledWith({ y: PART_TOP, animated: true });
});

it.each([
  ['at the top of the page', 80, 0],
  ['further down', 250, 300],
  ['just far enough down', 250, 150],
])('stays where it is when the part is in view, %s', async (_, height, offset) => {
  const { scrollTo, show } = await open(height, offset);
  await show('2026-03-15');
  expect(scrollTo).not.toHaveBeenCalled();
});
