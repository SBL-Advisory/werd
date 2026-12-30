/**
 * @jest-environment node
 */
import { formatGregorian, formatHijri, formatTime } from '@/features/prayer/domain/format';
import {
  adjustmentText,
  arabicNumerals,
  durationShort,
  durationWords,
  signedNumber,
} from '@/i18n/numbers';
import {
  addDays,
  calendarDateIn,
  dateKey,
  isValidTimeZone,
  zonedParts,
} from '@/features/prayer/domain/zoned-date';

describe('zoned dates', () => {
  it('read the wall clock of an instant in any zone', () => {
    const instant = new Date('2026-03-08T12:00:00Z');
    expect(zonedParts(instant, 'America/New_York')).toMatchObject({ day: 8, hour: 8, minute: 0 });
    expect(zonedParts(instant, 'Asia/Kathmandu')).toMatchObject({ hour: 17, minute: 45 });
    expect(zonedParts(new Date('2026-03-08T00:00:00Z'), 'UTC').hour).toBe(0);
  });

  it('put an instant on different days either side of the date line', () => {
    const instant = new Date('2026-01-01T11:00:00Z');
    expect(calendarDateIn(instant, 'Pacific/Kiritimati')).toEqual({ year: 2026, month: 1, day: 2 });
    expect(calendarDateIn(instant, 'Pacific/Pago_Pago')).toEqual({ year: 2026, month: 1, day: 1 });
  });

  it('add days across months, years and leap days', () => {
    expect(addDays({ year: 2028, month: 2, day: 28 }, 1)).toEqual({
      year: 2028,
      month: 2,
      day: 29,
    });
    expect(addDays({ year: 2026, month: 12, day: 31 }, 1)).toEqual({
      year: 2027,
      month: 1,
      day: 1,
    });
    expect(addDays({ year: 2026, month: 3, day: 1 }, -1)).toEqual({
      year: 2026,
      month: 2,
      day: 28,
    });
    expect(dateKey({ year: 2026, month: 3, day: 8 })).toBe('2026-03-08');
  });

  it('tell valid zone names from invalid ones', () => {
    expect(isValidTimeZone('Asia/Riyadh')).toBe(true);
    expect(isValidTimeZone('Not/AZone')).toBe(false);
  });
});

describe('formatting', () => {
  const day = { year: 2026, month: 3, day: 8 };

  it('shows the Hijri date by the Umm al-Qura calendar', () => {
    expect(formatHijri(day, 0, 'en')).toBe('Ramadan 19, 1447 AH');
    expect(formatHijri(day, 1, 'en')).toBe('Ramadan 20, 1447 AH');
    expect(formatHijri(day, -2, 'en')).toBe('Ramadan 17, 1447 AH');
  });

  it('limits the Hijri adjustment to two days', () => {
    expect(formatHijri(day, 9, 'en')).toBe(formatHijri(day, 2, 'en'));
  });

  it('shows times in the location zone and the interface language', () => {
    const instant = new Date('2026-03-08T12:00:00Z');
    expect(formatTime(instant, 'Asia/Riyadh', 'en', false)).toBe('3:00 PM');
    expect(formatTime(instant, 'America/New_York', 'en', false)).toBe('8:00 AM');
  });

  it.each(['ar', 'en'] as const)('shows times on the 24-hour clock in %s', (language) => {
    const at = (utc: string) => formatTime(new Date(utc), 'Asia/Riyadh', language, true);
    expect(at('2026-03-08T15:04:00Z')).toBe('18:04');
    expect(at('2026-03-08T02:07:00Z')).toBe('05:07');
    expect(at('2026-03-08T09:00:00Z')).toBe('12:00');
    // After midnight, which some engines count as 24.
    expect(at('2026-03-08T21:05:00Z')).toBe('00:05');
    expect(at('2026-03-08T21:00:00Z')).toBe('00:00');
  });

  it('shows the Gregorian date of the calendar day', () => {
    expect(formatGregorian(day, 'en')).toBe('Sunday, March 8, 2026');
  });

  it('writes Arabic dates and times with Arabic numerals (0-9), never Hindi ones', () => {
    const hindi = /[\u0660-\u0669\u06f0-\u06f9]/;
    expect(formatGregorian(day, 'ar')).not.toMatch(hindi);
    expect(formatGregorian(day, 'ar')).toContain('2026');
    const time = formatTime(new Date('2026-03-08T12:00:00Z'), 'Asia/Riyadh', 'ar', false);
    expect(time).not.toMatch(hindi);
    expect(time).toContain('3:00');
    expect(formatHijri(day, 0, 'ar') ?? '').not.toMatch(hindi);
  });
});

describe('durations', () => {
  it('spell Arabic counts with the right noun form', () => {
    expect(durationWords(1, 0, 'ar')).toBe('ساعة واحدة');
    expect(durationWords(2, 2, 'ar')).toBe('ساعتين ودقيقتين');
    expect(durationWords(0, 5, 'ar')).toBe('5 دقائق');
    expect(durationWords(3, 24, 'ar')).toBe('3 ساعات و24 دقيقة');
    expect(durationWords(0, 10, 'ar')).toBe('10 دقائق');
    expect(durationWords(0, 11, 'ar')).toBe('11 دقيقة');
  });

  it('spell English counts with singular and plural', () => {
    expect(durationWords(1, 1, 'en')).toBe('1 hour and 1 minute');
    expect(durationWords(0, 24, 'en')).toBe('24 minutes');
  });

  it('shorten for display', () => {
    expect(durationShort(1, 24, 'en')).toBe('1 h 24 min');
    expect(durationShort(0, 7, 'en')).toBe('7 min');
    expect(durationShort(1, 24, 'ar')).toBe('1 س 24 د');
  });

  it('turns any Hindi or Persian digits and separators into Arabic numerals', () => {
    expect(arabicNumerals('٣:٠٥ م')).toBe('3:05 م');
    expect(arabicNumerals('۱۲')).toBe('12');
    expect(arabicNumerals('٢٤٫٥ و١٬٠٠٠')).toBe('24.5 و1,000');
    expect(arabicNumerals('12:05')).toBe('12:05');
  });
});

describe('numbers with a sign', () => {
  // The marks that keep a part of a line apart, in its own left-to-right order.
  const isolated = (text: string) => `\u2066${text}\u2069`;

  it('keep the sign on its side of the number in Arabic', () => {
    expect(signedNumber('45°', 'ar')).toBe(isolated('45°'));
    expect(adjustmentText(5, 'ar')).toBe(isolated('+5'));
    expect(adjustmentText(-1, 'ar')).toBe(isolated('-1'));
  });

  it('need no marks in English', () => {
    expect(signedNumber('45°', 'en')).toBe('45°');
    expect([-2, 0, 2].map((n) => adjustmentText(n, 'en'))).toEqual(['-2', '0', '+2']);
  });
});
