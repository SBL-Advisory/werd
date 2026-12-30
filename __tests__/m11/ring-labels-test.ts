/**
 * @jest-environment node
 */
import {
  dayRing,
  labelAngles,
  labelLead,
  LEAD_DEGREES,
  PRAYER_BEAD,
  ringLayout,
  ringPoint,
  type RingLayout,
} from '@/features/prayer/domain/day-ring';
import { defaultCalculation } from '@/features/prayer/domain/default-calculation';
import { HIGH_LATITUDE_RULES } from '@/features/prayer/domain/methods';
import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';
import { addDays, instantAt } from '@/features/prayer/domain/zoned-date';

const CITIES = {
  Oslo: { latitude: 59.913, longitude: 10.752, timeZone: 'Europe/Oslo', country: 'NO' },
  Stockholm: { latitude: 59.329, longitude: 18.069, timeZone: 'Europe/Stockholm', country: 'SE' },
  London: { latitude: 51.509, longitude: -0.126, timeZone: 'Europe/London', country: 'GB' },
  Tromso: { latitude: 69.65, longitude: 18.96, timeZone: 'Europe/Oslo', country: 'NO' },
  Makkah: { latitude: 21.427, longitude: 39.826, timeZone: 'Asia/Riyadh', country: 'SA' },
  Cairo: { latitude: 30.063, longitude: 31.25, timeZone: 'Africa/Cairo', country: 'EG' },
};
/** The ring reaches to 10 dp from each side of the screen. */
const LAYOUTS = [320, 360, 411].flatMap((screen) =>
  [1, 1.2].map((text) => ringLayout(screen - 20, text)),
);

/** How many pairs of labels cover each other. The texts shrink to stay inside their boxes. */
function overlaps(angles: number[], layout: RingLayout): number {
  const at = angles.map((angle) => ringPoint(angle, layout.labelsX, layout.labelsY));
  let count = 0;
  at.forEach((p, i) => {
    for (const q of at.slice(i + 1)) {
      const beside = Math.abs(p.x - q.x) >= layout.labelWidth;
      const above = Math.abs(p.y - q.y) >= layout.labelHeight;
      if (!beside && !above) count++;
    }
  });
  return count;
}

/** The indexes in order around the ring, starting from the first label. */
function around(angles: number[]): number[] {
  const from = (angle: number) => (angle - angles[0]! + 720) % 360;
  return angles.map((_, i) => i).sort((a, b) => from(angles[a]!) - from(angles[b]!));
}

describe('the labels around the ring', () => {
  // Without this, the year below would prove nothing.
  let crowdedInNorth = 0;

  const cases = Object.entries(CITIES).flatMap(([name, city]) =>
    HIGH_LATITUDE_RULES.map((rule) => ({ name, city, rule })),
  );

  it.each(cases)('never cover each other in $name with $rule, all year', ({ name, city, rule }) => {
    const settings = { ...defaultCalculation(city.country), highLatitudeRule: rule };
    let unled = 0;
    let covered = 0;
    let farthest = 0;
    let disordered = 0;
    for (let i = 0; i < 365; i++) {
      const date = addDays({ year: 2026, month: 1, day: 1 }, i);
      const { times } = adhanProvider.daily(city, date, settings);
      const midnight = instantAt(date, 0, city.timeZone);
      const angles = dayRing(times, null, midnight, city.timeZone).markers.map((m) => m.angle);
      expect(angles).toHaveLength(6);
      for (const layout of LAYOUTS) {
        const placed = labelAngles(angles, layout);
        covered += overlaps(placed, layout);
        if (name === 'Oslo' && overlaps(angles, layout)) crowdedInNorth++;
        // Isha is before Fajr where the two are at the same minute.
        const inOrder = angles.map((angle, k) => (k === 0 ? angle + 0.01 : angle));
        if (String(around(placed)) !== String(around(inOrder))) disordered++;
        placed.forEach((angle, k) => {
          const far = Math.abs(angle - angles[k]!) > LEAD_DEGREES;
          if (far !== (labelLead(angles[k]!, angle, layout) !== null)) unled++;
        });
        farthest = Math.max(farthest, ...placed.map((angle, k) => Math.abs(angle - angles[k]!)));
      }
    }
    expect(covered).toBe(0);
    expect(disordered).toBe(0);
    expect(unled).toBe(0);
    // 12 degrees is 48 minutes on the ring.
    const most = name === 'Tromso' ? 40 : rule === 'MiddleOfTheNight' ? 17 : 12;
    expect(farthest).toBeLessThanOrEqual(most);
    if (name === 'Makkah') expect(farthest).toBe(0);
  });

  it('would cover each other in the north if they stayed beside their beads', () => {
    expect(crowdedInNorth).toBeGreaterThan(100);
  });

  const layout = LAYOUTS[0]!;

  it('stay beside their beads when there is room', () => {
    const angles = [255, 275, 7, 57, 96, 118.5];
    expect(labelAngles(angles, LAYOUTS[4]!)).toEqual(angles);
  });

  it('move apart evenly, across the top of the ring too', () => {
    const [before, after] = labelAngles([356, 4], layout) as [number, number];
    expect(before).toBeLessThan(356);
    expect(after).toBeGreaterThan(4);
    expect(356 - before).toBe(after - 4);
    expect(overlaps([before, after], layout)).toBe(0);
  });

  it('keep the order they came in when their times are the same', () => {
    const placed = labelAngles([200, 240, 90, 90, 90, 160], layout);
    expect(overlaps(placed, layout)).toBe(0);
    expect(placed[2]).toBeLessThan(placed[3]!);
    expect(placed[3]).toBeLessThan(placed[4]!);
  });

  it('put Isha before Fajr when both are at the same minute of the night', () => {
    const placed = labelAngles([199, 235, 2, 60, 158, 199], layout);
    expect(overlaps(placed, layout)).toBe(0);
    expect(placed[5]).toBeLessThan(placed[0]!);
  });

  it('are tied to a far bead by a line that ends at their edge', () => {
    // Four times within 45 minutes, as on a January day in Tromso.
    const angles = [285, 351, 355, 359, 2, 70];
    const placed = labelAngles(angles, layout);
    const lead = labelLead(351, placed[1]!, layout)!;
    const at = ringPoint(placed[1]!, layout.labelsX, layout.labelsY);
    expect(Math.hypot(lead.from.x, lead.from.y)).toBeCloseTo(layout.radius + PRAYER_BEAD);
    const across = Math.abs(lead.to.x - at.x) / (layout.labelWidth / 2);
    const down = Math.abs(lead.to.y - at.y) / (layout.labelHeight / 2);
    expect(Math.max(across, down)).toBeCloseTo(1);
    expect(labelLead(285, 285 - LEAD_DEGREES, layout)).toBeNull();
  });

  it('are placed for a single time, and for none', () => {
    expect(labelAngles([90], layout)).toEqual([90]);
    expect(labelAngles([], layout)).toEqual([]);
  });
});
