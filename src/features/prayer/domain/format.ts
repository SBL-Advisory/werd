import { arabicNumerals } from '@/i18n/numbers';
import type { Language } from '@/state/settings-types';

import { addDays, middayUtc, type CalendarDate } from './zoned-date';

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

/** A prayer time as the clock reads in the location's time zone. */
export function formatTime(time: Date, timeZone: string, language: Language): string {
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
