import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { CHANNELS, type Translate } from './domain/content';
import type { NotificationScheduler } from './domain/reconcile';

/**
 * Whether the phone has the timing controls Werd explains: exact alarms and
 * battery optimization. Android only; iOS delivers a scheduled local
 * notification on time and has neither setting.
 */
export const HAS_TIMING_CONTROLS = Platform.OS === 'android';

/**
 * iOS plays no sound for a local notification unless its content asks for
 * one. On Android the channel decides the sound, so nothing is added there.
 */
const SOUND = Platform.OS === 'ios' ? { sound: 'default' } : {};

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
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: request.fireAt,
        channelId: request.channelId,
        delivery: request.channelId === CHANNELS.prayers ? 'alarmClock' : 'bestEffort',
      },
    });
  },
  async cancel(id) {
    await Notifications.cancelScheduledNotificationAsync(id);
  },
};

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

/**
 * `askable` covers both "never asked" and "refused once": Android 13 and later
 * report both as denied with `canAskAgain`, so they cannot be told apart.
 * `blocked` means the prompt will not show again and only system settings help.
 */
export type PermissionState = 'granted' | 'askable' | 'blocked';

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

export async function sendTestNotification(t: Translate, color: string): Promise<void> {
  await ensureChannels(t);
  await Notifications.scheduleNotificationAsync({
    identifier: 'test',
    content: {
      title: t('notifications.testTitle'),
      body: t('notifications.testBody'),
      color,
      ...SOUND,
    },
    trigger: { channelId: CHANNELS.prayers },
  });
}
