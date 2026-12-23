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
