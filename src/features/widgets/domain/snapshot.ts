import {
  formatGregorian,
  formatGregorianShort,
  formatHijri,
  formatTime,
} from '@/features/prayer/domain/format';
import type { PrayerCalculationProvider } from '@/features/prayer/domain/prayer-calculation';
import { addDays, calendarDateIn, dateKey, instantAt } from '@/features/prayer/domain/zoned-date';
import type {
  CalculationSettings,
  Language,
  PrayerName,
  UserLocation,
  WidgetDate,
} from '@/state/settings-types';
import type { ThemePreference } from '@/theme/theme';

import type { WidgetAppearance } from './appearance';

/**
 * Days of prayer times handed to the widgets, as many as the alerts are planned
 * for, so they stay right if the app is not opened for long.
 */
export const WIDGET_DAYS = 30;

/**
 * Bumped when the shape changes; the widget ignores a snapshot it does not know.
 * Added fields keep the version: the widget reads them with defaults, so it
 * goes on working with a snapshot an older app wrote.
 */
export const WIDGET_SNAPSHOT_VERSION = 1;

/** Interface words for the widget, already in the app's language. `{d}` marks the duration. */
export type WidgetLabels = {
  next: string;
  /** Such as "in {d}". */
  until: string;
  /** Such as "began {d} ago". */
  since: string;
  lessThanMinute: string;
  hourUnit: string;
  minuteUnit: string;
  passed: string;
  now: string;
  /** Shown when the stored days have run out. */
  stale: string;
};

export type WidgetTime = {
  prayer: PrayerName;
  /** The prayer's name in the app's language. */
  name: string;
  /** Milliseconds since the epoch. */
  at: number;
  /** The time as the app shows it, with 0-9 digits. */
  time: string;
};

export type WidgetDay = {
  date: string;
  /** Midnight at the location, in milliseconds since the epoch. */
  startsAt: number;
  /** With the weekday: "Sunday, March 8, 2026". */
  gregorian: string;
  /** Without the weekday, with a short month: "Mar 8, 2026". */
  gregorianShort: string;
  hijri: string | null;
  times: WidgetTime[];
};

export type WidgetSnapshot = {
  version: typeof WIDGET_SNAPSHOT_VERSION;
  language: Language;
  rtl: boolean;
  theme: ThemePreference;
  place: string;
  /** Which date the prayer widgets show. */
  dateDisplay: WidgetDate;
  /** Whether the widgets that list the day show sunrise. `times` holds it either way. */
  showSunrise: boolean;
  /** The colour and background transparency of the widgets. */
  appearance: WidgetAppearance;
  labels: WidgetLabels;
  days: WidgetDay[];
};

type SnapshotInput = {
  provider: PrayerCalculationProvider;
  location: UserLocation;
  calculation: CalculationSettings;
  hijriAdjustment: number;
  language: Language;
  /** Whether times are written on the 24-hour clock. */
  hour24: boolean;
  theme: ThemePreference;
  place: string;
  dateDisplay: WidgetDate;
  showSunrise: boolean;
  appearance: WidgetAppearance;
  /** Prayer names in the app's language. */
  names: Record<PrayerName, string>;
  labels: WidgetLabels;
  now: Date;
  days?: number;
};

/**
 * Everything the home screen widgets show, worked out by the app: the widget
 * side only picks the current and next entries by the clock. Starts from
 * yesterday, so just after midnight the widget still knows Isha.
 */
export function buildWidgetSnapshot(input: SnapshotInput): WidgetSnapshot {
  const { location, language } = input;
  const today = calendarDateIn(input.now, location.timeZone);
  const days: WidgetDay[] = [];
  for (let offset = -1; offset < (input.days ?? WIDGET_DAYS); offset++) {
    const date = addDays(today, offset);
    const schedule = input.provider.daily(location, date, input.calculation);
    days.push({
      date: dateKey(date),
      startsAt: instantAt(date, 0, location.timeZone).getTime(),
      gregorian: formatGregorian(date, language),
      gregorianShort: formatGregorianShort(date, language),
      hijri: formatHijri(date, input.hijriAdjustment, language),
      times: schedule.times.flatMap(({ prayer, time }) =>
        time
          ? [
              {
                prayer,
                name: input.names[prayer],
                at: time.getTime(),
                time: formatTime(time, location.timeZone, language, input.hour24),
              },
            ]
          : [],
      ),
    });
  }
  return {
    version: WIDGET_SNAPSHOT_VERSION,
    language,
    rtl: language === 'ar',
    theme: input.theme,
    place: input.place,
    dateDisplay: input.dateDisplay,
    showSunrise: input.showSunrise,
    appearance: input.appearance,
    labels: input.labels,
    days,
  };
}
