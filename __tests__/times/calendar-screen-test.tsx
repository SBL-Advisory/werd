import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo, Alert, StyleSheet } from 'react-native';

import CalendarScreen from '@/app/calendar';
import { SPEAK_PAUSE } from '@/components/stepper';
import { migrate } from '@/db/migrations';
import { loadAppSettings } from '@/db/settings-repository';
import type { Database } from '@/db/types';
import { HijriStepper } from '@/features/calendar/components/hijri-stepper';
import { MonthGrid } from '@/features/calendar/components/month-grid';
import { monthLabel, monthOf } from '@/features/calendar/domain/month';
import { defaultCalculation } from '@/features/prayer/domain/default-calculation';
import { formatGregorian, formatHijri, formatTime } from '@/features/prayer/domain/format';
import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';
import type { CalendarDate } from '@/features/prayer/domain/zoned-date';
import { readyI18n } from '@/i18n';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';
import { attachDatabase, useSettings } from '@/state/settings-store';
import { DEFAULT_SETTINGS, type UserLocation } from '@/state/settings-types';

import { memoryDatabase } from '../helpers/node-sqlite';

// Jest's own stand-in is a phone on the 24-hour clock.
jest.mock('expo-localization', () => {
  const calendars = () => [{ timeZone: 'Asia/Riyadh', uses24hourClock: false }];
  return { getCalendars: calendars, useCalendars: calendars, getLocales: () => [] };
});
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual<typeof import('react-native')>('react-native').View,
}));

// Loading the screen takes long on a busy machine.
jest.setTimeout(60_000);

const RIYADH: UserLocation = {
  latitude: 24.69,
  longitude: 46.72,
  cityId: null,
  countryCode: 'SA',
  displayName: 'Riyadh',
  displayNameAr: null,
  timeZone: 'Asia/Riyadh',
  source: 'manual',
};
const settings = defaultCalculation('SA');
const march = (day: number): CalendarDate => ({ year: 2026, month: 3, day });
/** What a day of the grid is called, but for the mark of today. */
const dayName = (date: CalendarDate, adjustment = 0) =>
  `${formatGregorian(date, 'en')}, ${formatHijri(date, adjustment, 'en')}`;
const dayButton = (date: CalendarDate, adjustment = 0) =>
  screen.getByRole('button', { name: new RegExp(`${dayName(date, adjustment)}$`) });
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const timesOf = (date: CalendarDate) =>
  adhanProvider
    .daily(RIYADH, date, settings)
    .times.map(
      ({ prayer, time }) =>
        `${en.prayers[prayer]}, ${formatTime(time!, 'Asia/Riyadh', 'en', false)}`,
    );
/** The rows of prayer times on screen, from the first to the last. */
const shownTimes = () =>
  screen
    .queryAllByLabelText(/^(Fajr|Sunrise|Dhuhr|Asr|Maghrib|Isha), /)
    .map((row) => row.props.accessibilityLabel as string);
const spoken = () => jest.mocked(AccessibilityInfo.announceForAccessibility).mock.calls.flat();

type Drawn = { children: Drawn[] };

let db: Database;

beforeEach(async () => {
  // 18:00 on 8 March 2026 in Riyadh, 19 Ramadan 1447.
  jest.useFakeTimers({ now: new Date('2026-03-08T15:00:00Z') });
  jest.mocked(AccessibilityInfo.announceForAccessibility).mockClear();
  await readyI18n('en');
  db = memoryDatabase();
  await migrate(db);
  attachDatabase(db);
  useSettings.setState({
    ...DEFAULT_SETTINGS,
    language: 'en',
    location: RIYADH,
    calculation: settings,
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('the today mark', () => {
  const marked = () => screen.getAllByRole('button', { name: /^Today, / });

  it("moves to the next day at midnight, on the location's clock", async () => {
    jest.setSystemTime(new Date('2026-03-08T20:58:00Z'));
    await render(<CalendarScreen />);
    expect(marked().map((d) => d.props.accessibilityLabel)).toEqual([
      `Today, ${dayName(march(8))}`,
    ]);
    const ground = StyleSheet.flatten(marked()[0]!.props.style).backgroundColor;
    expect(ground).toBeTruthy();
    // 23:59, then midnight.
    await act(async () => jest.advanceTimersByTime(60_000));
    expect(marked()[0]).toBe(dayButton(march(8)));
    await act(async () => jest.advanceTimersByTime(60_000));
    expect(marked().map((d) => d.props.accessibilityLabel)).toEqual([
      `Today, ${dayName(march(9))}`,
    ]);
    expect(StyleSheet.flatten(marked()[0]!.props.style).backgroundColor).toBe(ground);
    expect(StyleSheet.flatten(dayButton(march(8)).props.style).backgroundColor).toBeUndefined();
    // The times below follow it.
    expect(shownTimes()).toEqual(timesOf(march(9)));
  });

  it('keeps its Gregorian day when the Hijri date is moved', async () => {
    useSettings.setState({ hijriAdjustment: -1 });
    await render(<CalendarScreen />);
    expect(marked().map((d) => d.props.accessibilityLabel)).toEqual([
      `Today, ${dayName(march(8), -1)}`,
    ]);
    expect(within(marked()[0]!).getByText('18')).toBeTruthy();
  });
});

describe('the prayer times of a day', () => {
  const title = (date: CalendarDate) =>
    screen.queryByRole('header', { name: dayName(date).split(', Ramadan')[0] });

  it("are today's at first, in the order of the day", async () => {
    await render(<CalendarScreen />);
    expect(
      screen.getByRole('header', { name: `Today, ${formatGregorian(march(8), 'en')}` }),
    ).toBeTruthy();
    expect(shownTimes()).toEqual(timesOf(march(8)));
    expect(dayButton(march(8)).props.accessibilityState).toEqual({ selected: true });
  });

  it('change with the day that is pressed, under its own date', async () => {
    await render(<CalendarScreen />);
    await fireEvent.press(dayButton(march(15)));
    expect(title(march(15))).toBeTruthy();
    expect(shownTimes()).toEqual(timesOf(march(15)));
    expect(shownTimes()).not.toEqual(timesOf(march(8)));
    expect(dayButton(march(15)).props.accessibilityState).toEqual({ selected: true });
    expect(dayButton(march(8)).props.accessibilityState).toEqual({ selected: false });
  });

  it('are hidden while another month is shown, and come back with the day', async () => {
    await render(<CalendarScreen />);
    await fireEvent.press(dayButton(march(15)));
    await press(en.calendar.next);
    expect(shownTimes()).toEqual([]);
    expect(screen.getByText(en.calendar.chooseDay)).toBeTruthy();
    await press(en.calendar.previous);
    expect(shownTimes()).toEqual(timesOf(march(15)));
    await press(en.calendar.next);
    await press(en.calendar.today);
    expect(shownTimes()).toEqual(timesOf(march(8)));
  });

  it('are left out without a location, and the days are not buttons', async () => {
    useSettings.setState({ location: null });
    await render(<CalendarScreen />);
    expect(screen.queryByRole('button', { name: /March/ })).toBeNull();
    expect(screen.getAllByLabelText(/March 10, 2026/)).toHaveLength(1);
    expect(shownTimes()).toEqual([]);
    expect(screen.queryByText(en.calendar.chooseDay)).toBeNull();
  });
});

describe('the Hijri adjustment', () => {
  const decrease = en.prayerSettings.decrease.replace('{{name}}', en.prayerSettings.hijri);

  it('is made in the calendar, which changes at once', async () => {
    // The last day before Ramadan 1447, so one day back shows the month before.
    jest.setSystemTime(new Date('2026-02-18T09:00:00Z'));
    const today = { year: 2026, month: 2, day: 18 };
    await render(<CalendarScreen />);
    const before = monthLabel(today, 'hijri', 0, 'en');
    const after = monthLabel(today, 'hijri', -1, 'en');
    expect(after).not.toBe(before);
    expect(screen.getByRole('header', { name: before })).toBeTruthy();
    await press(decrease);
    expect(screen.getByRole('header', { name: after })).toBeTruthy();
    expect((await loadAppSettings(db)).hijriAdjustment).toBe(-1);
  });

  it('is mentioned only while there is one', async () => {
    await render(<CalendarScreen />);
    expect(screen.queryByText(/now moved by/)).toBeNull();
    await press(decrease);
    expect(screen.getByText('Hijri dates are now moved by -1 d.')).toBeTruthy();
  });

  it('keeps the buttons where they are when it comes and goes', async () => {
    await render(<CalendarScreen />);
    const note = () => screen.getByText(/now moved by/, { includeHiddenElements: true });
    const order = () => {
      const drawn = JSON.stringify(screen.toJSON());
      return [drawn.indexOf(decrease), drawn.indexOf('now moved by')] as const;
    };
    // Its place is taken from the start, unseen, and below the buttons.
    expect(StyleSheet.flatten(note().parent!.props.style).opacity).toBe(0);
    expect(order()[0]).toBeLessThan(order()[1]);
    await press(decrease);
    expect(StyleSheet.flatten(note().parent!.props.style)?.opacity).toBeUndefined();
    expect(order()[0]).toBeLessThan(order()[1]);
  });

  it('has its sign on the right side in Arabic', async () => {
    await readyI18n('ar');
    useSettings.setState({ language: 'ar', hijriAdjustment: -1 });
    await render(<CalendarScreen />);
    const days = ar.prayerSettings.days.replace('{{value}}', '\u2066-1\u2069');
    expect(screen.getByText(ar.calendar.moved.replace('{{days}}', days))).toBeTruthy();
    expect(screen.getByText(days)).toBeTruthy();
  });

  it('is one number in the calendar and in the settings, also while it is being saved', async () => {
    let release = () => {};
    const { runAsync } = db;
    db.runAsync = async (...args) => {
      await new Promise<void>((done) => (release = done));
      return runAsync.apply(db, args);
    };
    await render(
      <>
        <HijriStepper />
        <HijriStepper bare />
      </>,
    );
    const buttons = () => screen.getAllByRole('button', { name: decrease });
    await fireEvent.press(buttons()[0]!);
    expect(useSettings.getState().hijriAdjustment).toBe(0);
    expect(screen.getAllByText('-1 d')).toHaveLength(2);
    await fireEvent.press(buttons()[1]!);
    expect(screen.getAllByText('-2 d')).toHaveLength(2);
    await act(async () => release());
    await act(async () => release());
    expect((await loadAppSettings(db)).hijriAdjustment).toBe(-2);
  });

  it('is read out in full words, in Arabic too', async () => {
    await readyI18n('ar');
    useSettings.setState({ language: 'ar', hijriAdjustment: -1 });
    await render(<CalendarScreen />);
    await press(ar.prayerSettings.decrease.replace('{{name}}', ar.prayerSettings.hijri));
    await act(async () => jest.advanceTimersByTime(SPEAK_PAUSE));
    expect(spoken()).toEqual(['إنقاص يومين']);
  });

  it('says so when it cannot be saved, and stays as it was', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await render(<CalendarScreen />);
    db.runAsync = async () => {
      throw new Error('disk full');
    };
    await press(decrease);
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert.mock.lastCall?.[1]).toBe(en.common.saveFailed);
    expect(useSettings.getState().hijriAdjustment).toBe(0);
  });
});

describe('the grid', () => {
  it.each([
    ['4 weeks', 2026, 2],
    ['5 weeks', 2026, 3],
    ['6 weeks', 2026, 8],
  ])('has room for 6 weeks in a month of %s', async (_, year, month) => {
    await render(
      <MonthGrid
        month={monthOf({ year, month, day: 15 }, 'gregorian', 0)}
        todayKey=""
        adjustment={0}
        language="en"
        chosenKey=""
      />,
    );
    const rows = (screen.toJSON() as unknown as Drawn).children.slice(1);
    expect(rows.map((row) => row.children.length)).toEqual(Array(6).fill(7));
    // Every place holds the lines of a day, so that a row without one is as high.
    for (const cell of rows.flatMap((row) => row.children)) expect(cell.children).toHaveLength(2);
  });
});

describe('for a screen reader', () => {
  it('says which month came up', async () => {
    await render(<CalendarScreen />);
    await press(en.calendar.next);
    await press(en.calendar.next);
    await press(en.calendar.previous);
    await press(en.calendar.today);
    const label = (date: CalendarDate) => monthLabel(date, 'hijri', 0, 'en');
    expect(spoken()).toEqual([
      label({ year: 2026, month: 4, day: 1 }),
      label({ year: 2026, month: 5, day: 1 }),
      label({ year: 2026, month: 4, day: 1 }),
      label(march(8)),
    ]);
  });

  it('leaves out the names of the weekdays on both systems', async () => {
    await render(<CalendarScreen />);
    const sunday = screen.getByText('Sun', { includeHiddenElements: true });
    expect(screen.queryByText('Sun', { includeHiddenElements: false })).toBeNull();
    const row = sunday.parent!;
    expect(row.props).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
  });
});
