/**
 * @jest-environment node
 */
import { formatGregorian, formatHijri, formatTime } from '@/features/prayer/domain/format';
import { durationShort, durationWords, localDigits } from '@/i18n/numbers';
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
    expect(formatTime(instant, 'Asia/Riyadh', 'en')).toBe('3:00 PM');
    expect(formatTime(instant, 'America/New_York', 'en')).toBe('8:00 AM');
  });

  it('shows the Gregorian date of the calendar day', () => {
    expect(formatGregorian(day, 'en')).toBe('Sunday, March 8, 2026');
  });

  it('writes Arabic dates and times with Arabic-Indic digits', () => {
    expect(formatGregorian(day, 'ar')).not.toMatch(/[0-9]/);
    expect(formatGregorian(day, 'ar')).toContain('٢٠٢٦');
    expect(formatTime(new Date('2026-03-08T12:00:00Z'), 'Asia/Riyadh', 'ar')).toContain('٣:٠٠');
  });
});

describe('durations', () => {
  it('spell Arabic counts with the right noun form', () => {
    expect(durationWords(1, 0, 'ar')).toBe('ساعة واحدة');
    expect(durationWords(2, 2, 'ar')).toBe('ساعتان ودقيقتان');
    expect(durationWords(0, 5, 'ar')).toBe('٥ دقائق');
    expect(durationWords(3, 24, 'ar')).toBe('٣ ساعات و٢٤ دقيقة');
    expect(durationWords(0, 10, 'ar')).toBe('١٠ دقائق');
    expect(durationWords(0, 11, 'ar')).toBe('١١ دقيقة');
  });

  it('spell English counts with singular and plural', () => {
    expect(durationWords(1, 1, 'en')).toBe('1 hour and 1 minute');
    expect(durationWords(0, 24, 'en')).toBe('24 minutes');
  });

  it('shorten for display', () => {
    expect(durationShort(1, 24, 'en')).toBe('1 h 24 min');
    expect(durationShort(0, 7, 'en')).toBe('7 min');
    expect(durationShort(1, 24, 'ar')).toBe('١ س ٢٤ د');
    expect(localDigits('12:05', 'en')).toBe('12:05');
  });
});
