import {
  clampHijriAdjustment,
  formatter,
  hijriFormatter,
  locale,
} from '@/features/prayer/domain/format';
import {
  addDays,
  dateKey,
  middayUtc,
  type CalendarDate,
} from '@/features/prayer/domain/zoned-date';
import { arabicNumerals } from '@/i18n/numbers';
import type { Language } from '@/state/settings-types';

/** Which calendar the grid's months follow. The other one is shown small in each day. */
export type CalendarMode = 'hijri' | 'gregorian';

/** A day in the Umm al-Qura calendar. Month is 1 to 12. */
export type HijriParts = { year: number; month: number; day: number };

export type MonthDay = {
  date: CalendarDate;
  key: string;
  /** The day of the month in the grid's calendar. */
  day: number;
  /** The day of the month in the other calendar, or null where it is unknown. */
  other: number | null;
};

export type CalendarMonth = {
  mode: CalendarMode;
  /** The Gregorian date of the month's first day. */
  start: CalendarDate;
  length: number;
  /** Empty cells before the first day, in a week that starts on Sunday. */
  leadingBlanks: number;
  days: MonthDay[];
};

/**
 * The Umm al-Qura day for a civil day, shifted by the user's adjustment, as
 * the app's Hijri date line shows it. Null where the engine has no Islamic calendar.
 */
export function hijriParts(date: CalendarDate, adjustment: number): HijriParts | null {
  const f = hijriFormatter('en', { year: 'numeric', month: 'numeric', day: 'numeric' });
  if (!f) return null;
  const values: Record<string, number> = {};
  for (const part of f.formatToParts(middayUtc(addDays(date, clampHijriAdjustment(adjustment))))) {
    if (part.type === 'year' || part.type === 'month' || part.type === 'day') {
      values[part.type] = Number(arabicNumerals(part.value));
    }
  }
  const { year, month, day } = values;
  if (!year || !month || !day) return null;
  return { year, month, day };
}

export function hijriSupported(): boolean {
  return hijriParts({ year: 2026, month: 1, day: 1 }, 0) !== null;
}

function gregorianLength({ year, month }: CalendarDate): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * The month that holds `anchor`. A Hijri month is found by walking real days
 * through Intl's Umm al-Qura calendar rather than by Hijri arithmetic of our
 * own, so it always agrees with the date shown elsewhere in the app. Where
 * the engine has no Islamic calendar, the Gregorian month is returned.
 */
export function monthOf(
  anchor: CalendarDate,
  mode: CalendarMode,
  adjustment: number,
): CalendarMonth {
  const hijri = mode === 'hijri' ? hijriParts(anchor, adjustment) : null;
  if (mode === 'hijri' && hijri) {
    const start = addDays(anchor, -(hijri.day - 1));
    const length = hijriParts(addDays(start, 29), adjustment)?.day === 30 ? 30 : 29;
    return build('hijri', start, length, (date, i) => ({
      day: i + 1,
      other: date.day,
    }));
  }
  const start = { ...anchor, day: 1 };
  return build('gregorian', start, gregorianLength(start), (date) => ({
    day: date.day,
    other: hijriParts(date, adjustment)?.day ?? null,
  }));
}

function build(
  mode: CalendarMode,
  start: CalendarDate,
  length: number,
  numbers: (date: CalendarDate, index: number) => { day: number; other: number | null },
): CalendarMonth {
  const days = Array.from({ length }, (_, i) => {
    const date = addDays(start, i);
    return { date, key: dateKey(date), ...numbers(date, i) };
  });
  return { mode, start, length, leadingBlanks: middayUtc(start).getUTCDay(), days };
}

export function nextMonth(month: CalendarMonth, adjustment: number): CalendarMonth {
  return monthOf(addDays(month.start, month.length), month.mode, adjustment);
}

export function previousMonth(month: CalendarMonth, adjustment: number): CalendarMonth {
  return monthOf(addDays(month.start, -1), month.mode, adjustment);
}

/** The month and year of a day in either calendar, such as "Ramadan 1447 AH" or "March 2026". */
export function monthLabel(
  date: CalendarDate,
  mode: CalendarMode,
  adjustment: number,
  language: Language,
): string {
  const options: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' };
  if (mode === 'hijri') {
    const f = hijriFormatter(language, options);
    if (f)
      return arabicNumerals(f.format(middayUtc(addDays(date, clampHijriAdjustment(adjustment)))));
  }
  return arabicNumerals(
    formatter(locale(language), { ...options, timeZone: 'UTC' }).format(middayUtc(date)),
  );
}

/** The months of the other calendar that a month spans, such as "February - March 2026". */
export function otherMonthsLabel(
  month: CalendarMonth,
  adjustment: number,
  language: Language,
): string {
  const other: CalendarMode = month.mode === 'hijri' ? 'gregorian' : 'hijri';
  const first = monthLabel(month.start, other, adjustment, language);
  const last = monthLabel(addDays(month.start, month.length - 1), other, adjustment, language);
  return first === last ? first : `${first} - ${last}`;
}

/** Short weekday names from Sunday to Saturday. */
export function weekdayNames(language: Language): string[] {
  const f = formatter(locale(language), { weekday: 'short', timeZone: 'UTC' });
  // 2026-03-08 is a Sunday.
  return Array.from({ length: 7 }, (_, i) =>
    f.format(middayUtc({ year: 2026, month: 3, day: 8 + i })),
  );
}
