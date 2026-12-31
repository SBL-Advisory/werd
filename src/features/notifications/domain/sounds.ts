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

/** The title in a media address, if it has one. */
function titleIn(uri: string): string | undefined {
  const written = /[?&]title=([^&#]*)/.exec(uri)?.[1];
  try {
    return written && decodeURIComponent(written);
  } catch {
    return written;
  }
}

/**
 * Whether two addresses name the same media file. The phone's list of sounds
 * writes the row of a copy made by Werd in another way than Werd got it: with
 * the volume `external` for `external_primary`, and with or without the title.
 * The phone can number its media again, so where both have a title it counts.
 */
export function sameFile(a: string, b: string): boolean {
  const row = (uri: string) => addressInList(uri).replace(/\?.*$/, '');
  if (row(a) !== row(b)) return false;
  const [one, other] = [titleIn(a), titleIn(b)];
  return one === undefined || other === undefined || one === other;
}

/** The address the phone's list of sounds has for a copy made by Werd, by which it marks the row. */
export function addressInList(uri: string): string {
  return uri.replace('content://media/external_primary/', 'content://media/external/');
}

/** The user's own file, if a sound from the phone's list is one that is chosen already. */
export function ownFile(
  sound: AlertSound,
  preferences: NotificationPreferences,
): AlertSound | null {
  if (!('uri' in sound)) return null;
  const { uri } = sound;
  return soundsIn(preferences).find((s) => s.kind === 'file' && sameFile(s.uri, uri)) ?? null;
}

/** Whether any chosen sound is this file, in whatever way it names it. */
export function usesFile(preferences: NotificationPreferences, uri: string): boolean {
  return soundsIn(preferences).some((s) => 'uri' in s && sameFile(s.uri, uri));
}

/** The copied files that `before` used and `after` no longer does. */
export function droppedFiles(
  before: NotificationPreferences,
  after: NotificationPreferences,
): string[] {
  return soundsIn(before).flatMap((s) =>
    s.kind === 'file' && !usesFile(after, s.uri) ? [s.uri] : [],
  );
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
