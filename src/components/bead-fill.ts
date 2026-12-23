/**
 * How a count out of a total reads as a row of beads. Up to `max` there is one
 * bead for each item. Past it the row keeps `max` beads and fills in
 * proportion, where a row that is started never reads as empty and a row that
 * is unfinished never reads as full.
 */
export function beadFill(
  done: number,
  total: number,
  max: number,
): { beads: number; filled: number } {
  if (!(total > 0) || !(max > 0)) return { beads: 0, filled: 0 };
  const beads = Math.min(Math.floor(total), Math.floor(max));
  if (beads === 0) return { beads: 0, filled: 0 };
  const count = Math.max(0, Math.min(total, done));
  if (count <= 0) return { beads, filled: 0 };
  if (count >= total) return { beads, filled: beads };
  if (total <= max) return { beads, filled: Math.floor(count) };
  return { beads, filled: Math.max(1, Math.min(beads - 1, Math.round((count / total) * beads))) };
}
