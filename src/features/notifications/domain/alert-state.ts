import type { PrayerName } from '@/state/settings-types';

import { CHANNELS } from './content';
import type { NotificationPreferences } from './preferences';
import { channelOf, DEFAULT_SOUND, playedSound, type AlertSound } from './sounds';

/**
 * `askable` covers both "never asked" and "refused once": Android 13 and later
 * report both as denied with `canAskAgain`, so they cannot be told apart.
 * `blocked` means the prompt will not show again and only system settings help.
 */
export type PermissionState = 'granted' | 'askable' | 'blocked';

/**
 * What the user left of a notification category in Android's settings: `off`
 * shows nothing, `quiet` makes no sound.
 */
export type CategoryLevel = 'on' | 'quiet' | 'off';
/** By channel ID. A channel that is not there yet has nothing against it. */
export type CategoryLevels = ReadonlyMap<string, CategoryLevel>;

/** What Werd knows of the phone. Null until it has been read. */
export type PhoneState = {
  permission: PermissionState | null;
  /** Whether alarms can fire at the exact minute. */
  exact: boolean | null;
  levels: CategoryLevels | null;
  /** The addresses of chosen sounds that can no longer be played. */
  missing: ReadonlySet<string>;
};

/**
 * Whether alerts will come, and if not, the first thing to do about it.
 * `unknown` claims nothing.
 */
export type AlertState = 'off' | 'unknown' | 'notAllowed' | 'noLocation' | 'category' | 'on';

/** A category that shows nothing, or makes no sound although the user chose one in Werd. */
export type LimitedCategory = {
  /** The sound of a category of prayer alerts; null for the reminders. */
  sound: AlertSound | null;
  level: 'quiet' | 'off';
};

export function isMissing(sound: AlertSound, missing: ReadonlySet<string>): boolean {
  return 'uri' in sound && missing.has(sound.uri);
}

/** What is wrong with the category an alert with this sound comes in, or with the reminders' for null. */
export function limitOf(
  sound: AlertSound | null,
  { levels, missing }: Pick<PhoneState, 'levels' | 'missing'>,
): LimitedCategory | null {
  // An alert whose sound is gone has moved to the default category.
  const real = sound && isMissing(sound, missing) ? DEFAULT_SOUND : sound;
  const level = levels?.get(real ? channelOf(real) : CHANNELS.reminders) ?? 'on';
  if (level === 'on') return null;
  // The reminders are quieter by design, and silence is what a silent alert was chosen for.
  if (level === 'quiet' && (!real || real.kind === 'silent')) return null;
  return { sound: real, level };
}

/** The categories, of those the chosen alerts come in, that the user limited in the phone's settings. */
export function limitedCategories(
  preferences: NotificationPreferences,
  phone: Pick<PhoneState, 'levels' | 'missing'>,
): LimitedCategory[] {
  const used: (AlertSound | null)[] = [];
  for (const [prayer, alert] of Object.entries(preferences.prayers)) {
    if (alert.enabled) used.push(playedSound(preferences, prayer as PrayerName));
  }
  if (Object.values(preferences.reminders).some((r) => r.enabled)) used.push(null);
  const limited = new Map<string, LimitedCategory>();
  for (const sound of used) {
    const limit = limitOf(sound, phone);
    if (limit) limited.set(limit.sound ? channelOf(limit.sound) : CHANNELS.reminders, limit);
  }
  return [...limited.values()];
}

export function alertState(
  preferences: NotificationPreferences,
  hasLocation: boolean,
  phone: PhoneState,
): AlertState {
  if (!preferences.enabled) return 'off';
  if (phone.permission === null) return 'unknown';
  if (phone.permission !== 'granted') return 'notAllowed';
  // Nothing is scheduled without one, not even a reminder at a clock time.
  if (!hasLocation) return 'noLocation';
  if (phone.levels === null) return 'unknown';
  return limitedCategories(preferences, phone).length > 0 ? 'category' : 'on';
}

/** The prayers whose alerts will really be shown. */
export function shownPrayers(
  preferences: NotificationPreferences,
  phone: PhoneState,
): Record<PrayerName, boolean> {
  return Object.fromEntries(
    Object.entries(preferences.prayers).map(([prayer, alert]) => [
      prayer,
      alert.enabled &&
        limitOf(playedSound(preferences, prayer as PrayerName), phone)?.level !== 'off',
    ]),
  ) as Record<PrayerName, boolean>;
}
