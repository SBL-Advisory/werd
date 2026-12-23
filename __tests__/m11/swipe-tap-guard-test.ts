import { isSwipe, SWIPE_SLOP } from '@/components/swipe-tap-guard';

describe('telling a swipe between tabs from a tap', () => {
  it('leaves a tap alone, however the finger settles', () => {
    expect(isSwipe(0, 0)).toBe(false);
    expect(isSwipe(SWIPE_SLOP, 0)).toBe(false);
    expect(isSwipe(-SWIPE_SLOP, 3)).toBe(false);
  });

  it('takes a touch that moves sideways, in either direction', () => {
    expect(isSwipe(SWIPE_SLOP + 1, 0)).toBe(true);
    expect(isSwipe(-(SWIPE_SLOP + 1), 0)).toBe(true);
    expect(isSwipe(220, 12)).toBe(true);
    expect(isSwipe(-220, -12)).toBe(true);
  });

  it('leaves a scroll up or down alone, even one that drifts sideways', () => {
    expect(isSwipe(0, 300)).toBe(false);
    expect(isSwipe(40, 300)).toBe(false);
    expect(isSwipe(-40, -41)).toBe(false);
    expect(isSwipe(60, 60)).toBe(false);
  });
});
