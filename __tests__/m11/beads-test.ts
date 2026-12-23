import { beadFill } from '@/components/bead-fill';

describe('a count as a row of beads', () => {
  it('has one bead for each item while they fit', () => {
    expect(beadFill(0, 9, 24)).toEqual({ beads: 9, filled: 0 });
    expect(beadFill(3, 9, 24)).toEqual({ beads: 9, filled: 3 });
    expect(beadFill(9, 9, 24)).toEqual({ beads: 9, filled: 9 });
    expect(beadFill(1, 1, 33)).toEqual({ beads: 1, filled: 1 });
  });

  it('fills in proportion when there are more items than beads', () => {
    expect(beadFill(50, 100, 33)).toEqual({ beads: 33, filled: 17 });
    expect(beadFill(0, 100, 33)).toEqual({ beads: 33, filled: 0 });
    expect(beadFill(100, 100, 33)).toEqual({ beads: 33, filled: 33 });
  });

  it('never reads as empty once started, or as full before the end', () => {
    expect(beadFill(1, 1000, 33).filled).toBe(1);
    expect(beadFill(999, 1000, 33).filled).toBe(32);
  });

  it('keeps a count within its total', () => {
    expect(beadFill(12, 9, 24)).toEqual({ beads: 9, filled: 9 });
    expect(beadFill(-2, 9, 24)).toEqual({ beads: 9, filled: 0 });
  });

  it('has no beads without anything to count', () => {
    expect(beadFill(0, 0, 24)).toEqual({ beads: 0, filled: 0 });
    expect(beadFill(3, 9, 0)).toEqual({ beads: 0, filled: 0 });
    expect(beadFill(0, Number.NaN, 24)).toEqual({ beads: 0, filled: 0 });
  });
});
