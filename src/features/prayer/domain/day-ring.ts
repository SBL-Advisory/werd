import type { PrayerName } from '@/state/settings-types';

import type { PrayerTime } from './prayer-calculation';
import type { UpcomingPrayer } from './schedule';
import { zonedParts } from './zoned-date';

const DAY_MINUTES = 24 * 60;
/** Minutes from one small bead of the ring to the next. */
export const SEED_MINUTES = 20;
/** A small bead closer than this to a time's bead is left out, so the larger bead stands clear. */
export const SEED_CLEARANCE_MINUTES = 24;

export type RingMarker = {
  prayer: PrayerName;
  time: Date;
  /** Degrees clockwise from the top of the ring. */
  angle: number;
  state: 'passed' | 'next' | 'upcoming';
};

export type RingSeed = {
  /** Minutes after midnight. */
  minutes: number;
  angle: number;
  /** Behind now, on the way from now to the next prayer, or the rest of the day. */
  state: 'passed' | 'coming' | 'rest';
};

export type DayRing = { nowAngle: number; markers: RingMarker[]; seeds: RingSeed[] };

/** Minutes after midnight on the clock of a time zone. */
export function minutesOfDay(instant: Date, timeZone: string): number {
  const { hour, minute } = zonedParts(instant, timeZone);
  return hour * 60 + minute;
}

/**
 * Where a time of day sits on the ring, in degrees clockwise from the top.
 * The ring is a 24-hour clock with noon at the top and midnight at the bottom.
 */
export function ringAngle(minutes: number): number {
  return (((((minutes - DAY_MINUTES / 2) / DAY_MINUTES) * 360) % 360) + 360) % 360;
}

/** Minutes from one time of day forward to another, around the clock. */
function forward(from: number, to: number): number {
  return (((to - from) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
}

/** The shorter way round the clock between two times of day, in minutes. */
function apart(a: number, b: number): number {
  const way = forward(a, b);
  return Math.min(way, DAY_MINUTES - way);
}

/**
 * The day as a ring of beads: a large bead for each of the day's times, small
 * beads between them, and where now falls.
 *
 * The bead of the next prayer is found by name and carries the next prayer's
 * own time. After Isha that is the Fajr bead with tomorrow's Fajr, a minute or
 * two from today's, so the ring never shows a time that has already gone by as
 * the one to come.
 */
export function dayRing(
  times: PrayerTime[],
  next: UpcomingPrayer | null,
  now: Date,
  timeZone: string,
): DayRing {
  const nowMinutes = minutesOfDay(now, timeZone);
  const placed = times.flatMap(({ prayer, time }) => {
    const isNext = next?.prayer === prayer;
    const at = isNext ? next.time : time;
    return at ? [{ prayer, time: at, isNext, minutes: minutesOfDay(at, timeZone) }] : [];
  });
  const markers: RingMarker[] = placed.map(({ prayer, time, isNext, minutes }) => ({
    prayer,
    time,
    angle: ringAngle(minutes),
    state: isNext ? 'next' : time.getTime() <= now.getTime() ? 'passed' : 'upcoming',
  }));

  // The stretch from now to the next prayer, when it is less than a day away.
  const untilNext = next ? next.time.getTime() - now.getTime() : 0;
  const stretch =
    next && untilNext > 0 && untilNext < DAY_MINUTES * 60_000
      ? forward(nowMinutes, minutesOfDay(next.time, timeZone))
      : 0;

  const seeds: RingSeed[] = [];
  for (let minutes = 0; minutes < DAY_MINUTES; minutes += SEED_MINUTES) {
    if (placed.some((p) => apart(p.minutes, minutes) < SEED_CLEARANCE_MINUTES)) continue;
    const ahead = forward(nowMinutes, minutes);
    seeds.push({
      minutes,
      angle: ringAngle(minutes),
      state: ahead > 0 && ahead < stretch ? 'coming' : minutes <= nowMinutes ? 'passed' : 'rest',
    });
  }
  return { nowAngle: ringAngle(nowMinutes), markers, seeds };
}

/** The ring's radius: no larger than this, and smaller on a narrow phone. */
const MAX_RADIUS = 128;
const MIN_RADIUS = 84;
/** The radius of a prayer's bead. */
export const PRAYER_BEAD = 10;
/** The box of a time's label: a name over its time. */
const LABEL_WIDTH = 50;
const LABEL_HEIGHT = 32;
/** From the ring to the nearer side of a label beside it, and of a label above or below it. */
const LABEL_GAP_X = PRAYER_BEAD + 7;
const LABEL_GAP_Y = PRAYER_BEAD + 6;
/** The least space between two labels side by side. */
const LABEL_SPACE = 4;

export type RingLayout = {
  radius: number;
  height: number;
  labelWidth: number;
  labelHeight: number;
  /** The middles of the labels sit on an ellipse of this half width and half height. */
  labelsX: number;
  labelsY: number;
};

/** The sizes of the ring and its labels in a given width, with text enlarged `textScale` times. */
export function ringLayout(width: number, textScale: number): RingLayout {
  const labelWidth = LABEL_WIDTH * textScale;
  const labelHeight = LABEL_HEIGHT * textScale;
  const radius = Math.max(MIN_RADIUS, Math.min(MAX_RADIUS, width / 2 - LABEL_GAP_X - labelWidth));
  return {
    radius,
    height: 2 * (radius + LABEL_GAP_Y + labelHeight),
    labelWidth,
    labelHeight,
    labelsX: radius + LABEL_GAP_X + labelWidth / 2,
    labelsY: radius + LABEL_GAP_Y + labelHeight / 2,
  };
}

/** A point on an ellipse around the middle of the ring, from degrees clockwise from the top. */
export function ringPoint(angle: number, rx: number, ry = rx): { x: number; y: number } {
  const a = (angle * Math.PI) / 180;
  return { x: rx * Math.sin(a), y: -ry * Math.cos(a) };
}

/** How far two labels in each other's way move apart at a time, in degrees each. */
const SPREAD_STEP = 0.5;
/** Far more steps than six labels ever need; the search ends whatever the times are. */
const SPREAD_ROUNDS = 1000;

/**
 * Where the labels of the beads at these angles go. A label is beside its bead
 * unless it would cover a neighbour: then the two move apart along the ring, only
 * as far as they need. The labels keep the order of their beads, and beads at the
 * same angle the order of the day they are given in. The ring closes, so of Fajr and
 * Isha at the same minute of the night, the first and the last of the day, Isha is
 * the one before.
 */
export function labelAngles(angles: readonly number[], layout: RingLayout): number[] {
  const placed = [...angles];
  const inDay = (a: number, b: number) => (Math.abs(a - b) > angles.length / 2 ? b - a : a - b);
  const order = angles.map((_, i) => i).sort((a, b) => angles[a]! - angles[b]! || inDay(a, b));
  const collide = (a: number, b: number) => {
    const p = ringPoint(placed[a]!, layout.labelsX, layout.labelsY);
    const q = ringPoint(placed[b]!, layout.labelsX, layout.labelsY);
    return (
      Math.abs(p.x - q.x) < layout.labelWidth + LABEL_SPACE &&
      Math.abs(p.y - q.y) < layout.labelHeight
    );
  };
  for (let round = 0; round < SPREAD_ROUNDS; round++) {
    let clear = true;
    order.forEach((a, i) => {
      const last = i === order.length - 1;
      const b = order[last ? 0 : i + 1]!;
      // How far b is ahead of a: below 0 once a push has sent a past it.
      const ahead = placed[b]! - placed[a]! + (last ? 360 : 0);
      // More than half the ring ahead, b is not in the way of a.
      if (ahead > 180 || (ahead >= 0 && !collide(a, b))) return;
      placed[a]! -= SPREAD_STEP;
      placed[b]! += SPREAD_STEP;
      clear = false;
    });
    if (clear) break;
  }
  return placed;
}

/** A label farther than this from its bead, in degrees, is tied to it by a line. */
export const LEAD_DEGREES = 12;

type Point = { x: number; y: number };

/**
 * The line from a bead to its label, or null where the label is close enough to
 * tell. It runs from the outer edge of the bead to the nearest point of the label.
 */
export function labelLead(
  bead: number,
  label: number,
  layout: RingLayout,
): { from: Point; to: Point } | null {
  if (Math.abs(label - bead) <= LEAD_DEGREES) return null;
  const from = ringPoint(bead, layout.radius + PRAYER_BEAD);
  const at = ringPoint(label, layout.labelsX, layout.labelsY);
  const near = (value: number, middle: number, size: number) =>
    Math.max(middle - size / 2, Math.min(middle + size / 2, value));
  return {
    from,
    to: { x: near(from.x, at.x, layout.labelWidth), y: near(from.y, at.y, layout.labelHeight) },
  };
}
