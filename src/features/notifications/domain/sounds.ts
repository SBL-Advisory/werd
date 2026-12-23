import type { PrayerName } from '@/state/settings-types';

import type { NotificationPreferences } from './preferences';

/** What a prayer alert plays. */
export type AlertSound =
  /** The phone's own notification sound. */
  | { kind: 'default' }
  | { kind: 'silent' }
  /** One of the phone's notification sounds. */
  | { kind: 'phone'; uri: string; name: string }
  /** The user's own file, copied to the phone's shared Notifications folder. */
  | { kind: 'file'; uri: string; name: string };

export const DEFAULT_SOUND: AlertSound = { kind: 'default' };

/** The channel that plays the phone's own notification sound, as before sounds could be chosen. */
export const DEFAULT_PRAYER_CHANNEL = 'prayers';
const PRAYER_CHANNEL_PREFIX = `${DEFAULT_PRAYER_CHANNEL}-`;

/** A short, stable name for a sound's address (FNV-1a, 32 bits). */
function shortHash(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * The Android channel that plays a sound. Android never changes the sound of a
 * channel once it exists, so every sound has a channel of its own.
 */
export function channelOf(sound: AlertSound): string {
  switch (sound.kind) {
    case 'default':
      return DEFAULT_PRAYER_CHANNEL;
    case 'silent':
      return `${PRAYER_CHANNEL_PREFIX}silent`;
    default:
      return `${PRAYER_CHANNEL_PREFIX}${shortHash(sound.uri)}`;
  }
}

/** Whether a channel is for prayer alerts, whatever its sound. */
export function isPrayerChannel(id: string): boolean {
  return id === DEFAULT_PRAYER_CHANNEL || id.startsWith(PRAYER_CHANNEL_PREFIX);
}

/**
 * The sound chosen for a prayer: its own, else the one for all prayers.
 * Sunrise is not a prayer, so without its own it keeps the phone's default.
 */
export function chosenSound(preferences: NotificationPreferences, prayer: PrayerName): AlertSound {
  const own = preferences.prayers[prayer].sound;
  if (own) return own;
  return prayer === 'sunrise' ? DEFAULT_SOUND : preferences.prayerSound;
}

/**
 * The sound a prayer's alert really plays. The user's own file is most likely
 * an azan, which announces that the time has begun: an alert moved earlier or
 * later plays the phone's default instead.
 */
export function playedSound(preferences: NotificationPreferences, prayer: PrayerName): AlertSound {
  const sound = chosenSound(preferences, prayer);
  const moved = preferences.prayers[prayer].offsetMinutes !== 0;
  return sound.kind === 'file' && moved ? DEFAULT_SOUND : sound;
}

/** Every sound set anywhere in the preferences, once each, the phone's default left out. */
export function soundsIn(preferences: NotificationPreferences): AlertSound[] {
  const all = [preferences.prayerSound, ...Object.values(preferences.prayers).map((p) => p.sound)];
  const byChannel = new Map<string, AlertSound>();
  for (const sound of all) {
    if (sound && sound.kind !== 'default') byChannel.set(channelOf(sound), sound);
  }
  return [...byChannel.values()];
}

/** The copied files that `before` used and `after` no longer does. */
export function droppedFiles(
  before: NotificationPreferences,
  after: NotificationPreferences,
): string[] {
  const files = (p: NotificationPreferences) =>
    soundsIn(p).flatMap((s) => (s.kind === 'file' ? [s.uri] : []));
  const kept = new Set(files(after));
  return files(before).filter((uri) => !kept.has(uri));
}

/** Reads a saved sound; null for anything that is not one. */
export function readSound(value: unknown): AlertSound | null {
  if (typeof value !== 'object' || value === null) return null;
  const { kind, uri, name } = value as Record<string, unknown>;
  if (kind === 'default' || kind === 'silent') return { kind };
  if ((kind === 'phone' || kind === 'file') && typeof uri === 'string' && uri !== '') {
    return { kind, uri, name: typeof name === 'string' ? name : '' };
  }
  return null;
}
