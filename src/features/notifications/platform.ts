import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { WerdSounds } from '../../../modules/werd-sounds';

import type { CategoryLevel, CategoryLevels, PermissionState } from './domain/alert-state';
import { CHANNELS, soundName, type Translate } from './domain/content';
import { isPlannedId } from './domain/plan';
import type { NotificationScheduler } from './domain/reconcile';
import { channelOf, DEFAULT_SOUND, isPrayerChannel, type AlertSound } from './domain/sounds';

/** Whether prayer alerts can have a chosen sound: Android 8 and later. */
export const CAN_CHOOSE_SOUND = WerdSounds?.canChoose ?? false;

/**
 * Whether the phone has the timing controls Werd explains: exact alarms and
 * battery optimization. Android only; iOS delivers a scheduled local
 * notification on time and has neither setting.
 */
export const HAS_TIMING_CONTROLS = Platform.OS === 'android';

/**
 * Whether the phone stops apps that are not opened for some months: Android 12
 * and later. Hearing alerts does not count as use.
 */
export const STOPS_UNUSED_APPS = Platform.OS === 'android' && Platform.Version >= 31;

/**
 * Most alerts scheduled at once. iOS keeps only the 64 soonest of an app: 12
 * days of the five prayers, or 7 days with sunrise and every reminder on.
 * Android 12 and later refuse more than 500 alarms per app, and each alert is
 * one. 30 days with everything on are 270 alerts, which leaves room for the
 * widgets' alarms and those of the libraries.
 */
export const MAX_SCHEDULED = Platform.OS === 'ios' ? 64 : 300;

/**
 * iOS plays no sound for a local notification unless its content asks for
 * one. On Android the channel decides the sound, so nothing is added there.
 */
const SOUND = Platform.OS === 'ios' ? { sound: 'default' } : {};

/**
 * On iPhone a prayer alert is time sensitive, so that a Focus such as Sleep
 * does not silence it and the notification summary does not hold it back. It
 * needs the entitlement in app.config.ts, and the user can turn it off.
 */
const PRAYER_LEVEL = Platform.OS === 'ios' ? ({ interruptionLevel: 'timeSensitive' } as const) : {};

/**
 * expo-notifications on Android (checked in its source, version 58):
 * - a date trigger uses `setExactAndAllowWhileIdle` when exact alarms are
 *   allowed and `setAndAllowWhileIdle` otherwise, which idle mode may defer;
 * - with `delivery: 'alarmClock'` it uses `setAlarmClock` when exact alarms are
 *   allowed, which neither idle mode nor battery saving defers. The status bar
 *   shows an alarm icon meanwhile, so only prayer alerts ask for it;
 * - one alarm per identifier, so scheduling an identifier again replaces it;
 * - requests are kept in the app's own storage and re-armed after a reboot.
 */
export const expoScheduler: NotificationScheduler = {
  async scheduled() {
    const requests = await Notifications.getAllScheduledNotificationsAsync();
    return requests.map((r) => ({
      id: r.identifier,
      signature: typeof r.content.data?.signature === 'string' ? r.content.data.signature : null,
    }));
  },
  async schedule(request, signature) {
    await Notifications.scheduleNotificationAsync({
      identifier: request.id,
      content: {
        title: request.title,
        body: request.body,
        color: request.color,
        data: { signature },
        ...SOUND,
        ...(isPrayerChannel(request.channelId) ? PRAYER_LEVEL : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: request.fireAt,
        channelId: request.channelId,
        delivery: isPrayerChannel(request.channelId) ? 'alarmClock' : 'bestEffort',
      },
    });
  },
  async cancel(id) {
    await Notifications.cancelScheduledNotificationAsync(id);
  },
  async cancelAll() {
    await Notifications.cancelAllScheduledNotificationsAsync();
  },
};

const DAY_MS = 24 * 60 * 60_000;

/**
 * Clears Werd's alerts that have been on the phone for more than a day. Android
 * shows at most 25 notifications of an app up to early Android 11, and 50 from
 * then on; past that it drops new ones without a word, and each alert is a
 * notification of its own. iOS has no such limit.
 */
export async function dismissOldAlerts(now: Date): Promise<void> {
  if (Platform.OS !== 'android') return;
  const oldest = now.getTime() - DAY_MS;
  for (const { date, request } of await Notifications.getPresentedNotificationsAsync()) {
    // By when it was shown: the day in its ID is the prayer's, and Isha can come after midnight.
    if (isPlannedId(request.identifier) && date < oldest) {
      await Notifications.dismissNotificationAsync(request.identifier);
    }
  }
}

/** Shows notifications that arrive while the app is open, as when it is closed. */
export function setForegroundHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Creates the channels, or renames them after a language change. Android 13
 * and later only show the permission prompt once a channel exists.
 */
export async function ensureChannels(t: Translate): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNELS.prayers, {
    name: t('notifications.channels.prayers'),
    importance: AndroidImportance.HIGH,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.setNotificationChannelAsync(CHANNELS.reminders, {
    name: t('notifications.channels.reminders'),
    importance: AndroidImportance.DEFAULT,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
}

/** The words Android's settings list a sound's channel under, or the reminders' for null. */
export function channelName(sound: AlertSound | null, t: Translate): string {
  if (!sound) return t('notifications.channels.reminders');
  if (sound.kind === 'default') return t('notifications.channels.prayers');
  return t('notifications.channels.prayersWithSound', { name: soundName(sound, t) });
}

/**
 * Creates the channels of the chosen sounds. Returns what each sound comes out
 * as: itself, or the phone's default where it cannot be played (its file was
 * deleted, or this phone cannot have chosen sounds).
 */
export async function ensureSounds(
  t: Translate,
  sounds: AlertSound[],
): Promise<(sound: AlertSound) => AlertSound> {
  const usable = new Set<string>([CHANNELS.prayers]);
  if (WerdSounds && CAN_CHOOSE_SOUND) {
    for (const sound of sounds) {
      if (sound.kind === 'default') continue;
      const id = channelOf(sound);
      const uri = sound.kind === 'silent' ? null : sound.uri;
      if (await WerdSounds.setChannel(id, channelName(sound, t), uri)) usable.add(id);
    }
  }
  return (sound) => (usable.has(channelOf(sound)) ? sound : DEFAULT_SOUND);
}

/** Whether the phone lets a notification play a sound. Not every sound a picker offers can be read by the system. */
export async function canPlay(t: Translate, sound: AlertSound): Promise<boolean> {
  return (await ensureSounds(t, [sound]))(sound) === sound;
}

/**
 * Deletes the prayer channels of sounds no longer chosen, so the system's list
 * for Werd stays short. Call it once no scheduled alert uses them.
 */
export async function removeUnusedSounds(sounds: AlertSound[]): Promise<void> {
  if (!CAN_CHOOSE_SOUND) return;
  const keep = new Set<string>([CHANNELS.prayers, ...sounds.map(channelOf)]);
  for (const { id } of await Notifications.getNotificationChannelsAsync()) {
    if (isPrayerChannel(id) && !keep.has(id))
      await Notifications.deleteNotificationChannelAsync(id);
  }
}

function levelOf({ importance, sound }: Notifications.NotificationChannel): CategoryLevel {
  if (importance === AndroidImportance.NONE) return 'off';
  // Below the default importance Android shows an alert without a sound.
  const low = importance === AndroidImportance.MIN || importance === AndroidImportance.LOW;
  // The user can also take the sound away alone. The channel for silence never has one.
  const quiet = low || sound === null;
  return quiet ? 'quiet' : 'on';
}

/** What the user left of each notification category in Android's settings. iPhone has none. */
export async function categoryLevels(): Promise<CategoryLevels> {
  if (Platform.OS !== 'android') return new Map();
  const channels = await Notifications.getNotificationChannelsAsync();
  return new Map(channels.map((channel) => [channel.id, levelOf(channel)]));
}

/** The chosen sounds that can no longer be played, by their address. */
export async function missingSounds(sounds: AlertSound[]): Promise<Set<string>> {
  const missing = new Set<string>();
  if (!WerdSounds) return missing;
  for (const sound of sounds) {
    if (
      (sound.kind === 'phone' || sound.kind === 'file') &&
      !(await WerdSounds.soundExists(sound.uri))
    ) {
      missing.add(sound.uri);
    }
  }
  return missing;
}

function permissionState(p: Notifications.NotificationPermissionsStatus): PermissionState {
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'askable' : 'blocked';
}

export async function notificationPermission(): Promise<PermissionState> {
  return permissionState(await Notifications.getPermissionsAsync());
}

/** Asks for permission, after the channels exist so Android shows the prompt. */
export async function requestNotificationPermission(t: Translate): Promise<PermissionState> {
  await ensureChannels(t);
  return permissionState(await Notifications.requestPermissionsAsync());
}

/** Whether alarms can fire at the exact minute. Always true below Android 12. */
export async function exactTimingAllowed(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  return (await Notifications.getExactAlarmPermissionsAsync()).granted;
}

/** Opens the system screen for exact alarms; resolves when the user comes back. */
export async function requestExactTiming(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
}

export async function openAppSettings(): Promise<void> {
  await Linking.openSettings();
}

/** The system list of apps under battery optimization. No permission is needed to open it. */
export async function openBatterySettings(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Linking.sendIntent('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS');
}

/**
 * Shows a notification now, with the sound a prayer alert would play. Resolves
 * to `hidden` when the user turned its category off, so that nothing would show.
 */
export async function sendTestNotification(
  t: Translate,
  color: string,
  sound: AlertSound = DEFAULT_SOUND,
): Promise<'shown' | 'hidden'> {
  await ensureChannels(t);
  const playable = await ensureSounds(t, [sound]);
  const channelId = channelOf(playable(sound));
  if ((await categoryLevels()).get(channelId) === 'off') return 'hidden';
  await Notifications.scheduleNotificationAsync({
    identifier: 'test',
    content: {
      title: t('notifications.testTitle'),
      body: t('notifications.testBody'),
      color,
      ...SOUND,
    },
    trigger: { channelId },
  });
  return 'shown';
}
