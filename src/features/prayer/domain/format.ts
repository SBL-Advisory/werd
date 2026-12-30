import { arabicNumerals } from '@/i18n/numbers';
import type { Language } from '@/state/settings-types';

import { addDays, middayUtc, zonedParts, type CalendarDate } from './zoned-date';

export const HIJRI_ADJUSTMENT_LIMIT = 2;

const formatters = new Map<string, Intl.DateTimeFormat>();

/** The locale for formatting, with Latin digits (0-9) in Arabic too. */
export function locale(language: Language, calendar?: string): string {
  const extensions = [...(calendar ? [`ca-${calendar}`] : []), 'nu-latn'];
  return `${language}-u-${extensions.join('-')}`;
}

/** A cached formatter: building one is slow on Hermes. */
export function formatter(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, options);
    formatters.set(key, f);
  }
  return f;
}

/**
 * A time as the clock reads in a time zone: "6:04 PM", or "18:04" on the 24-hour
 * clock. The latter is put together from its numbers, the same in both languages,
 * because engines differ in how they write it: some give midnight as 24.
 */
export function formatTime(
  time: Date,
  timeZone: string,
  language: Language,
  hour24: boolean,
): string {
  if (hour24) {
    const { hour, minute } = zonedParts(time, timeZone);
    return [hour, minute].map((n) => String(n).padStart(2, '0')).join(':');
  }
  return arabicNumerals(
    formatter(locale(language), { hour: 'numeric', minute: '2-digit', timeZone }).format(time),
  );
}

/** The Hijri adjustment kept within its limits, in whole days. */
export function clampHijriAdjustment(adjustment: number): number {
  return Math.max(
    -HIJRI_ADJUSTMENT_LIMIT,
    Math.min(HIJRI_ADJUSTMENT_LIMIT, Math.round(adjustment)),
  );
}

/** The Umm al-Qura formatter for these options, or null where the engine has no such calendar. */
export function hijriFormatter(
  language: Language,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat | null {
  try {
    const f = formatter(locale(language, 'islamic-umalqura'), { ...options, timeZone: 'UTC' });
    return f.resolvedOptions().calendar === 'islamic-umalqura' ? f : null;
  } catch {
    return null;
  }
}

export function formatGregorian(date: CalendarDate, language: Language): string {
  const text = formatter(locale(language), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(middayUtc(date));
  return arabicNumerals(text);
}

/**
 * The Hijri date by the Umm al-Qura calendar, shifted by the user's adjustment.
 * Returns null where the engine has no Islamic calendar.
 */
export function formatHijri(
  date: CalendarDate,
  adjustment: number,
  language: Language,
): string | null {
  const f = hijriFormatter(language, { day: 'numeric', month: 'long', year: 'numeric' });
  if (!f) return null;
  return arabicNumerals(f.format(middayUtc(addDays(date, clampHijriAdjustment(adjustment)))));
}

/** The Gregorian date without the weekday and with a short month, for tight spaces. */
export function formatGregorianShort(date: CalendarDate, language: Language): string {
  const text = formatter(locale(language), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(middayUtc(date));
  return arabicNumerals(text);
}
