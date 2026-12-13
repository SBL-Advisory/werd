import type {
  DailySchedule,
  PrayerCalculationProvider,
} from '@/features/prayer/domain/prayer-calculation';
import {
  addDays,
  calendarDateIn,
  dateKey,
  instantAt,
  type CalendarDate,
} from '@/features/prayer/domain/zoned-date';
import type { CalculationSettings, PrayerName, UserLocation } from '@/state/settings-types';

import { REMINDER_KEYS, REMINDER_PRAYER, type NotificationPreferences } from './preferences';

/** How many days ahead are scheduled. The app and a daily background task keep this topped up. */
export const HORIZON_DAYS = 7;

/**
 * Most notifications scheduled at once. Android 12 and later refuse more than
 * 500 alarms per app; each notification is one alarm. A week of five prayers,
 * sunrise and three reminders fits.
 */
export const MAX_SCHEDULED = 64;

export const ID_PREFIXES = ['prayer:', 'reminder:'] as const;

export type PlannedNotification =
  | {
      id: string;
      kind: 'prayer';
      prayer: PrayerName;
      offsetMinutes: number;
      /** The prayer time itself; the alert may be before or after it. */
      prayerTime: Date;
      fireAt: Date;
    }
  | {
      id: string;
      kind: 'reminder';
      reminder: (typeof REMINDER_KEYS)[number];
      fireAt: Date;
    };

type PlanInput = {
  provider: PrayerCalculationProvider;
  location: UserLocation;
  calculation: CalculationSettings;
  preferences: NotificationPreferences;
  now: Date;
  days?: number;
  limit?: number;
};

/**
 * Every notification due in the coming days, soonest first. IDs name the
 * alert and the day it belongs to, such as `prayer:fajr:2026-03-08`, so
 * planning again gives the same IDs and rescheduling replaces instead of
 * duplicating.
 */
export function planNotifications({
  provider,
  location,
  calculation,
  preferences,
  now,
  days = HORIZON_DAYS,
  limit = MAX_SCHEDULED,
}: PlanInput): PlannedNotification[] {
  if (!preferences.enabled) return [];
  const today = calendarDateIn(now, location.timeZone);
  const planned: PlannedNotification[] = [];

  // Yesterday is included because its Isha, or an alert after it, can fall after midnight.
  for (let offset = -1; offset < days; offset++) {
    const date = addDays(today, offset);
    const schedule = provider.daily(location, date, calculation);
    planned.push(...prayerAlerts(schedule, preferences));
    planned.push(...reminders(schedule, date, location.timeZone, preferences));
  }

  return planned
    .filter((n) => n.fireAt.getTime() > now.getTime())
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime())
    .slice(0, limit);
}

function prayerAlerts(
  schedule: DailySchedule,
  preferences: NotificationPreferences,
): PlannedNotification[] {
  const alerts: PlannedNotification[] = [];
  for (const { prayer, time } of schedule.times) {
    const alert = preferences.prayers[prayer];
    if (!alert.enabled || !time) continue;
    alerts.push({
      id: `prayer:${prayer}:${dateKey(schedule.date)}`,
      kind: 'prayer',
      prayer,
      offsetMinutes: alert.offsetMinutes,
      prayerTime: time,
      fireAt: new Date(time.getTime() + alert.offsetMinutes * 60_000),
    });
  }
  return alerts;
}

function reminders(
  schedule: DailySchedule,
  date: CalendarDate,
  timeZone: string,
  preferences: NotificationPreferences,
): PlannedNotification[] {
  const result: PlannedNotification[] = [];
  for (const key of REMINDER_KEYS) {
    const reminder = preferences.reminders[key];
    if (!reminder.enabled) continue;
    let fireAt: Date | null;
    if (reminder.mode === 'clock') {
      fireAt = instantAt(date, reminder.clockMinutes, timeZone);
    } else {
      const prayer = schedule.times.find((t) => t.prayer === REMINDER_PRAYER[key])?.time ?? null;
      fireAt = prayer ? new Date(prayer.getTime() + reminder.offsetMinutes * 60_000) : null;
    }
    if (fireAt) {
      result.push({
        id: `reminder:${key}:${dateKey(date)}`,
        kind: 'reminder',
        reminder: key,
        fireAt,
      });
    }
  }
  return result;
}
