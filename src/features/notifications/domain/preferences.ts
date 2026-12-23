import type { PrayerName } from '@/state/settings-types';

import { DEFAULT_SOUND, readSound, type AlertSound } from './sounds';

export type ReminderKey = 'morning' | 'evening' | 'sleep';

export const REMINDER_KEYS: readonly ReminderKey[] = ['morning', 'evening', 'sleep'];

/** The prayer each reminder can follow: morning after Fajr, evening after Asr, sleep after Isha. */
export const REMINDER_PRAYER: Record<ReminderKey, PrayerName> = {
  morning: 'fajr',
  evening: 'asr',
  sleep: 'isha',
};

export type PrayerAlert = {
  enabled: boolean;
  /** Minutes before (negative) or after (positive) the prayer time. */
  offsetMinutes: number;
  /** This prayer's own sound. Without it: the sound of all prayers, or for sunrise the phone's default. */
  sound?: AlertSound;
};

export type Reminder = {
  enabled: boolean;
  /** Follow a prayer by some minutes, or ring at a clock time. Both values are kept when switching. */
  mode: 'prayer' | 'clock';
  /** Minutes after the reminder's prayer. */
  offsetMinutes: number;
  /** Minutes after midnight, in the location's time zone. */
  clockMinutes: number;
};

export type NotificationPreferences = {
  /** The master switch. Nothing is scheduled while it is off. */
  enabled: boolean;
  prayers: Record<PrayerName, PrayerAlert>;
  /** What the five prayers play, unless one has a sound of its own. Android only. */
  prayerSound: AlertSound;
  reminders: Record<ReminderKey, Reminder>;
};

export const PRAYER_OFFSET_LIMIT = 60;
export const REMINDER_OFFSET_LIMIT = 180;
export const MINUTES_PER_DAY = 24 * 60;

/**
 * Off until the user turns notifications on. Prayers then alert at their time,
 * except sunrise, which is not a prayer. Azkar reminders stay off until each
 * one is turned on. Alerts play the phone's default sound until another is chosen.
 */
export const DEFAULT_NOTIFICATIONS: NotificationPreferences = {
  enabled: false,
  prayers: {
    fajr: { enabled: true, offsetMinutes: 0 },
    sunrise: { enabled: false, offsetMinutes: 0 },
    dhuhr: { enabled: true, offsetMinutes: 0 },
    asr: { enabled: true, offsetMinutes: 0 },
    maghrib: { enabled: true, offsetMinutes: 0 },
    isha: { enabled: true, offsetMinutes: 0 },
  },
  prayerSound: DEFAULT_SOUND,
  reminders: {
    morning: { enabled: false, mode: 'prayer', offsetMinutes: 30, clockMinutes: 7 * 60 },
    evening: { enabled: false, mode: 'prayer', offsetMinutes: 30, clockMinutes: 17 * 60 },
    sleep: { enabled: false, mode: 'clock', offsetMinutes: 60, clockMinutes: 22 * 60 },
  },
};

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function whole(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

/** Reads saved preferences, filling anything missing or unreadable from the defaults. */
export function normalizePreferences(value: unknown): NotificationPreferences {
  const raw = record(value);
  const rawPrayers = record(raw.prayers);
  const rawReminders = record(raw.reminders);
  const prayers = {} as NotificationPreferences['prayers'];
  for (const [prayer, fallback] of Object.entries(DEFAULT_NOTIFICATIONS.prayers)) {
    const p = record(rawPrayers[prayer]);
    const sound = readSound(p.sound);
    prayers[prayer as PrayerName] = {
      enabled: bool(p.enabled, fallback.enabled),
      offsetMinutes: whole(
        p.offsetMinutes,
        fallback.offsetMinutes,
        -PRAYER_OFFSET_LIMIT,
        PRAYER_OFFSET_LIMIT,
      ),
      ...(sound ? { sound } : {}),
    };
  }
  const reminders = {} as NotificationPreferences['reminders'];
  for (const key of REMINDER_KEYS) {
    const fallback = DEFAULT_NOTIFICATIONS.reminders[key];
    const r = record(rawReminders[key]);
    reminders[key] = {
      enabled: bool(r.enabled, fallback.enabled),
      mode: r.mode === 'prayer' || r.mode === 'clock' ? r.mode : fallback.mode,
      offsetMinutes: whole(r.offsetMinutes, fallback.offsetMinutes, 0, REMINDER_OFFSET_LIMIT),
      clockMinutes: whole(r.clockMinutes, fallback.clockMinutes, 0, MINUTES_PER_DAY - 1),
    };
  }
  return {
    enabled: bool(raw.enabled, DEFAULT_NOTIFICATIONS.enabled),
    prayers,
    prayerSound: readSound(raw.prayerSound) ?? DEFAULT_NOTIFICATIONS.prayerSound,
    reminders,
  };
}
