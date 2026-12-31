import {
  addDays,
  dateKey,
  instantAt,
  zonedParts,
  type CalendarDate,
} from '@/features/prayer/domain/zoned-date';

import { FARD, timeOf, type AzkarClock } from './clock';
import { WAKING_MINUTES } from './suggestion';

/**
 * One going through a list. Counts belong to it: the evening azkar are not
 * those of the morning, and the azkar after Asr not those after Dhuhr.
 */
export type Round = {
  listId: string;
  /** The day it belongs to, as an ISO date. A night belongs to the day before it. */
  day: string;
  /** Which round of that day, for the lists that have more than one. */
  part: string;
};

/** A round, and when it is the one of the moment, in milliseconds since the epoch. */
export type RoundSpan = Round & { start: number; end: number };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** When the azkar day starts without prayer times, in minutes after midnight. */
const DAY_START_CLOCK = 3 * 60;
/** When the evening and the night start without prayer times. */
const ASR_CLOCK = 15 * 60;

export function roundId({ listId, day, part }: Round): string {
  return `${listId}|${day}|${part}`;
}

type Start = { at: number; day: string; part: string };

/**
 * When the azkar day starts: with the waking azkar, an hour and a half before
 * Fajr, so a night read across midnight stays in one piece. Never before
 * midnight, and never before last night's Isha where that falls after it: until
 * then it is still evening. Where Isha is not before Fajr, as with the rule of
 * the middle of the night in a short one, the day starts at Fajr.
 */
function dayStart(midnight: number, fajr: number, lastIsha: number | null): number {
  const start = Math.max(midnight, fajr - WAKING_MINUTES * MINUTE);
  return lastIsha === null ? start : Math.max(start, Math.min(lastIsha, fajr));
}

function startsOn(listId: string, date: CalendarDate, index: number, clock: AzkarClock): Start[] {
  const { timeZone, schedules } = clock;
  const day = dateKey(date);
  const schedule = schedules?.[index];
  const at = (minutes: number) => instantAt(date, minutes, timeZone).getTime();
  const fajr = timeOf(schedule, 'fajr');
  const asr = () => timeOf(schedule, 'asr') ?? at(ASR_CLOCK);
  const azkarDay = () =>
    fajr === null
      ? at(DAY_START_CLOCK)
      : dayStart(at(0), fajr, timeOf(schedules?.[index - 1], 'isha'));
  switch (listId) {
    case 'morning-evening':
      return [
        { at: azkarDay(), day, part: 'morning' },
        { at: asr(), day, part: 'evening' },
      ];
    case 'after-prayer':
      return FARD.flatMap((prayer) => {
        const time = timeOf(schedule, prayer);
        return time === null ? [] : [{ at: time, day, part: prayer }];
      });
    // From midnight, for those who rise to pray in the night, or from their own
    // window where Fajr is so early that it opens the evening before.
    case 'waking':
      return [{ at: Math.min(at(0), (fajr ?? Infinity) - WAKING_MINUTES * MINUTE), day, part: '' }];
    // From Asr to Asr. Many go to sleep just before Fajr or after it, and those
    // azkar are the night's before, not the coming night's.
    case 'sleep':
      return [{ at: asr(), day, part: '' }];
    default:
      return [{ at: azkarDay(), day, part: '' }];
  }
}

/** Starts by clock and list: they change with the day, and are asked for each minute. */
const known = new WeakMap<AzkarClock, Map<string, Start[]>>();

function roundStarts(listId: string, clock: AzkarClock): Start[] {
  let lists = known.get(clock);
  if (!lists) known.set(clock, (lists = new Map()));
  let starts = lists.get(listId);
  if (!starts) {
    starts = [-1, 0, 1, 2]
      .flatMap((offset, index) => startsOn(listId, addDays(clock.today, offset), index, clock))
      .sort((a, b) => a.at - b.at);
    lists.set(listId, starts);
  }
  return starts;
}

/**
 * Without prayer times nothing says which prayer was just prayed, so the
 * after-prayer round is the hour on the clock: two prayers never share one.
 */
function hourRound(listId: string, now: Date, clock: AzkarClock): RoundSpan {
  const { hour, minute, second, ...date } = zonedParts(now, clock.timeZone);
  const seconds = Math.floor(now.getTime() / 1000) - minute * 60 - second;
  const start = seconds * 1000;
  return { listId, day: dateKey(date), part: `hour-${hour}`, start, end: start + HOUR };
}

/** The round of a list that `now` is in. `now` is on the clock's day, or in the round after it. */
export function roundAt(listId: string, now: Date, clock: AzkarClock): RoundSpan {
  const starts = roundStarts(listId, clock);
  const t = now.getTime();
  const index = starts.filter((s) => s.at <= t).length - 1;
  const start = starts[index];
  if (!start) return hourRound(listId, now, clock);
  const end =
    starts[index + 1]?.at ?? instantAt(addDays(clock.today, 3), 0, clock.timeZone).getTime();
  return { listId, day: start.day, part: start.part, start: start.at, end };
}

/** Whether a round had started by the Fajr of one of the clock's days. */
export function startedByFajr(round: RoundSpan, day: string, clock: AzkarClock): boolean {
  const { today, timeZone, schedules } = clock;
  const index = [-1, 0, 1, 2].findIndex((offset) => dateKey(addDays(today, offset)) === day);
  if (index < 0) return false;
  const fajr =
    timeOf(schedules?.[index], 'fajr') ??
    instantAt(addDays(today, index - 1), DAY_START_CLOCK, timeZone).getTime();
  return round.start <= fajr;
}

export function roundAfter(round: RoundSpan, clock: AzkarClock): RoundSpan {
  return roundAt(round.listId, new Date(round.end), clock);
}

/**
 * The round the reader opens: the one of the moment, or the one asked for when
 * that is the next to start. A reminder for the evening azkar set to a time on
 * the clock can come before Asr. A reminder tapped late opens the present round.
 */
export function roundToOpen(
  listId: string,
  now: Date,
  clock: AzkarClock,
  asked?: { day?: string; part?: string },
): RoundSpan {
  const current = roundAt(listId, now, clock);
  if (!asked?.day || !asked.part) return current;
  const next = roundAfter(current, clock);
  return next.day === asked.day && next.part === asked.part ? next : current;
}
