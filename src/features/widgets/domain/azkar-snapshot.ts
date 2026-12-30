import {
  suggestList,
  AFTER_PRAYER_MINUTES,
  WAKING_MINUTES,
} from '@/features/azkar/domain/suggestion';
import type { CollectionId } from '@/features/azkar/domain/schema';
import type { PrayerCalculationProvider } from '@/features/prayer/domain/prayer-calculation';
import { addDays, calendarDateIn, instantAt } from '@/features/prayer/domain/zoned-date';
import type { CalculationSettings, Language, UserLocation } from '@/state/settings-types';
import type { ThemePreference } from '@/theme/theme';

import type { WidgetAppearance } from './appearance';

/**
 * Bumped when the shape changes; the widget ignores a snapshot it does not know.
 * Added fields keep the version and are read with defaults.
 */
export const AZKAR_SNAPSHOT_VERSION = 1;

/** Interface words for the azkar widget. `{done}` and `{total}` mark the numbers. */
export type AzkarWidgetLabels = {
  /** The heading when nothing is suggested. */
  choose: string;
  allDone: string;
  /** Such as "{done} of {total} done". */
  progress: string;
  /** Such as "{done} of {total} lists done", for the small widget with no suggestion. */
  listsDone: string;
};

export type AzkarWidgetList = {
  id: CollectionId;
  /** The list's name in the app's language. */
  name: string;
  /** Azkar finished today, valid from `dayStart` until `dayEnd`. */
  done: number;
  total: number;
};

/** From `from` until the next segment, `list` is suggested (null: nothing is). */
export type AzkarWidgetSegment = {
  from: number;
  list: CollectionId | null;
  /** The heading, such as "Time for the morning azkar"; null with no list. */
  title: string | null;
};

export type AzkarWidgetSnapshot = {
  version: typeof AZKAR_SNAPSHOT_VERSION;
  rtl: boolean;
  theme: ThemePreference;
  /** The colour and background transparency of the widgets. */
  appearance: WidgetAppearance;
  labels: AzkarWidgetLabels;
  /** The daily lists in the order the app shows them. */
  lists: AzkarWidgetList[];
  /** Today, in milliseconds since the epoch: the counts are for this day only. */
  dayStart: number;
  dayEnd: number;
  /** In time order. Empty without a location. */
  segments: AzkarWidgetSegment[];
  /** The segments say nothing from here on. */
  segmentsUntil: number;
};

type Moment = NonNullable<ReturnType<typeof suggestList>>['moment'];

type AzkarSnapshotInput = {
  provider: PrayerCalculationProvider;
  /** Without one there are no prayer times, so nothing is suggested. */
  location: UserLocation | null;
  /** The zone today is counted in: the location's, or the phone's. */
  timeZone: string;
  calculation: CalculationSettings;
  language: Language;
  theme: ThemePreference;
  appearance: WidgetAppearance;
  labels: AzkarWidgetLabels;
  /** The headings for each moment of the day. */
  titles: Record<Moment, string>;
  lists: AzkarWidgetList[];
  now: Date;
  days?: number;
};

/**
 * Days of suggestions handed to the azkar widget. Only the app writes them, not
 * the daily background task, so they have to outlast a month without opening it.
 */
export const AZKAR_WIDGET_DAYS = 30;

const MINUTE = 60_000;

/**
 * What the azkar widget shows, worked out by the app. The suggestion only
 * changes at a prayer time, a fixed number of minutes before or after one,
 * or at midnight, so it is worked out at each of those moments and the
 * widget picks the last one that has started.
 */
export function buildAzkarSnapshot(input: AzkarSnapshotInput): AzkarWidgetSnapshot {
  const { location, timeZone, now } = input;
  const today = calendarDateIn(now, timeZone);
  const dayStart = instantAt(today, 0, timeZone).getTime();
  const dayEnd = instantAt(addDays(today, 1), 0, timeZone).getTime();
  const count = input.days ?? AZKAR_WIDGET_DAYS;

  const segments: AzkarWidgetSegment[] = [];
  let segmentsUntil = dayStart;
  if (location) {
    // Yesterday, so the widget is right just after midnight, through one
    // day past the last, whose times the sleep and waking windows need.
    const days = Array.from({ length: count + 2 }, (_, i) => {
      const date = addDays(today, i - 1);
      return {
        start: instantAt(date, 0, location.timeZone).getTime(),
        schedule: input.provider.daily(location, date, input.calculation),
      };
    });
    const pairs = days.slice(0, -1).map((day, i) => ({ ...day, tomorrow: days[i + 1]! }));
    segmentsUntil = days[days.length - 1]!.start;

    const moments = new Set<number>();
    for (const { start, schedule } of pairs) {
      moments.add(start);
      for (const { prayer, time } of schedule.times) {
        if (!time || prayer === 'sunrise') continue;
        const at = time.getTime();
        moments.add(at);
        moments.add(at + AFTER_PRAYER_MINUTES * MINUTE);
        if (prayer === 'fajr') moments.add(at - WAKING_MINUTES * MINUTE);
      }
    }
    // The last day only serves as tomorrow, but its waking window may begin
    // before its midnight ends the segments, when Fajr is very early.
    const lastFajr = days[days.length - 1]!.schedule.times.find((t) => t.prayer === 'fajr')?.time;
    if (lastFajr) moments.add(lastFajr.getTime() - WAKING_MINUTES * MINUTE);
    const sorted = [...moments].filter((t) => t >= pairs[0]!.start && t < segmentsUntil);
    sorted.sort((a, b) => a - b);

    let d = 0;
    for (const at of sorted) {
      while (d + 1 < pairs.length && pairs[d + 1]!.start <= at) d++;
      const { schedule, tomorrow } = pairs[d]!;
      const suggestion = suggestList(new Date(at), schedule, tomorrow.schedule);
      const list = suggestion?.list ?? null;
      const title = suggestion ? input.titles[suggestion.moment] : null;
      const last = segments[segments.length - 1];
      if (last && last.list === list && last.title === title) continue;
      segments.push({ from: at, list, title });
    }
  }

  return {
    version: AZKAR_SNAPSHOT_VERSION,
    rtl: input.language === 'ar',
    theme: input.theme,
    appearance: input.appearance,
    labels: input.labels,
    lists: input.lists,
    dayStart,
    dayEnd,
    segments,
    segmentsUntil,
  };
}
