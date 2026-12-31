/**
 * @jest-environment node
 */
import {
  hijriParts,
  hijriSupported,
  monthLabel,
  monthOf,
  nextMonth,
  otherMonthsLabel,
  previousMonth,
  weekdayNames,
  type CalendarMonth,
} from '@/features/calendar/domain/month';
import { formatGregorianShort, formatHijri } from '@/features/prayer/domain/format';
import { addDays, daysBetween } from '@/features/prayer/domain/zoned-date';

const HINDI = /[٠-٩۰-۹]/;
const MARCH_8 = { year: 2026, month: 3, day: 8 };

describe('Hijri days', () => {
  it('match the Hijri date line, with and without the adjustment', () => {
    expect(hijriSupported()).toBe(true);
    // formatHijri gives "Ramadan 19, 1447 AH" for this day (see the M2 calendar test).
    expect(hijriParts(MARCH_8, 0)).toEqual({ year: 1447, month: 9, day: 19 });
    expect(hijriParts(MARCH_8, 1)?.day).toBe(20);
    expect(hijriParts(MARCH_8, 9)).toEqual(hijriParts(MARCH_8, 2));
  });
});

describe('Hijri months', () => {
  it('hold the day they were asked for, from its first day', () => {
    const month = monthOf(MARCH_8, 'hijri', 0);
    expect(month.mode).toBe('hijri');
    expect(month.start).toEqual(addDays(MARCH_8, -18));
    expect(month.days[18]?.date).toEqual(MARCH_8);
    expect(month.days[18]?.day).toBe(19);
    expect(month.days[18]?.other).toBe(8);
    expect(hijriParts(month.start, 0)).toEqual({ year: 1447, month: 9, day: 1 });
    expect(formatHijri(month.start, 0, 'en')).toBe('Ramadan 1, 1447 AH');
  });

  it('are 29 or 30 days and follow on from each other with no gap, for two years', () => {
    let month: CalendarMonth = monthOf({ year: 2026, month: 1, day: 1 }, 'hijri', 0);
    for (let i = 0; i < 25; i++) {
      expect([29, 30]).toContain(month.length);
      const last = month.days[month.length - 1]!;
      expect(hijriParts(last.date, 0)?.day).toBe(month.length);
      const next = nextMonth(month, 0);
      expect(daysBetween(month.start, next.start)).toBe(month.length);
      expect(hijriParts(next.start, 0)?.day).toBe(1);
      month = next;
    }
  });

  it('go back to the same month after next and previous', () => {
    const month = monthOf(MARCH_8, 'hijri', 0);
    expect(previousMonth(nextMonth(month, 0), 0)).toEqual(month);
    expect(nextMonth(previousMonth(month, 0), 0)).toEqual(month);
  });

  it.each([-2, -1, 0, 1, 2])('agree with the Hijri date line for years, moved by %i', (moved) => {
    let month = monthOf({ year: 2026, month: 1, day: 1 }, 'hijri', moved);
    for (let i = 0; i < 36; i++) {
      expect(month.days.map((d) => d.day)).toEqual(
        month.days.map((d) => hijriParts(d.date, moved)?.day),
      );
      expect(month.days[0]?.day).toBe(1);
      const next = nextMonth(month, moved);
      expect(next.start).toEqual(addDays(month.start, month.length));
      expect(previousMonth(next, moved)).toEqual(month);
      // From any day of the month, its edges included, the same month is found.
      for (const day of [0, 14, month.length - 1]) {
        expect(monthOf(month.days[day]!.date, 'hijri', moved)).toEqual(month);
      }
      month = next;
    }
  });

  it.each([-2, -1, 1, 2])('are shown right inside Gregorian months, moved by %i', (moved) => {
    let month = monthOf({ year: 2026, month: 1, day: 1 }, 'gregorian', moved);
    for (let i = 0; i < 24; i++) {
      expect(month.days.map((d) => d.other)).toEqual(
        month.days.map((d) => hijriParts(d.date, moved)?.day),
      );
      const next = nextMonth(month, moved);
      expect(previousMonth(next, moved)).toEqual(month);
      month = next;
    }
  });

  it('move with the adjustment', () => {
    const plain = monthOf(MARCH_8, 'hijri', 0);
    const later = monthOf(MARCH_8, 'hijri', -1);
    expect(daysBetween(plain.start, later.start)).toBe(1);
  });
});

describe('Gregorian months', () => {
  it('start on the first and know leap years', () => {
    const feb = monthOf({ year: 2028, month: 2, day: 17 }, 'gregorian', 0);
    expect(feb.start).toEqual({ year: 2028, month: 2, day: 1 });
    expect(feb.length).toBe(29);
    expect(monthOf({ year: 2026, month: 2, day: 3 }, 'gregorian', 0).length).toBe(28);
  });

  it('put blanks before the first day, in weeks from Sunday', () => {
    // 1 March 2026 is a Sunday, 1 December 2026 a Tuesday.
    expect(monthOf(MARCH_8, 'gregorian', 0).leadingBlanks).toBe(0);
    expect(monthOf({ year: 2026, month: 12, day: 13 }, 'gregorian', 0).leadingBlanks).toBe(2);
  });

  it('show the Hijri day of each day', () => {
    const march = monthOf(MARCH_8, 'gregorian', 0);
    expect(march.days[7]?.day).toBe(8);
    expect(march.days[7]?.other).toBe(19);
    expect(nextMonth(march, 0).start).toEqual({ year: 2026, month: 4, day: 1 });
    expect(previousMonth(march, 0).start).toEqual({ year: 2026, month: 2, day: 1 });
  });
});

describe('labels', () => {
  it('name the month in either calendar and the months it spans in the other', () => {
    expect(monthLabel(MARCH_8, 'gregorian', 0, 'en')).toBe('March 2026');
    expect(monthLabel(MARCH_8, 'hijri', 0, 'en')).toBe('Ramadan 1447 AH');
    expect(otherMonthsLabel(monthOf(MARCH_8, 'hijri', 0), 0, 'en')).toBe(
      'February 2026 - March 2026',
    );
  });

  it('use 0-9 digits in Arabic', () => {
    const month = monthOf(MARCH_8, 'hijri', 0);
    const text = [
      monthLabel(MARCH_8, 'hijri', 0, 'ar'),
      monthLabel(MARCH_8, 'gregorian', 0, 'ar'),
      otherMonthsLabel(month, 0, 'ar'),
      formatGregorianShort(MARCH_8, 'ar'),
    ].join(' ');
    expect(text).not.toMatch(HINDI);
    expect(text).toContain('1447');
    expect(text).toContain('2026');
  });

  it('give seven weekdays from Sunday', () => {
    const names = weekdayNames('en');
    expect(names).toHaveLength(7);
    expect(names[0]).toBe('Sun');
    expect(names[6]).toBe('Sat');
    expect(formatGregorianShort(MARCH_8, 'en')).toBe('Mar 8, 2026');
  });
});
