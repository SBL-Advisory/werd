import { getAllScheduledNotificationsAsync } from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, AppState } from 'react-native';

import { useSettings } from '@/state/settings-store';

import { changePreferences } from './change-preferences';
import { notificationColor, type Translate } from './domain/content';
import { ID_PREFIXES } from './domain/plan';
import type { AlertSound } from './domain/sounds';
import {
  exactTimingAllowed,
  notificationPermission,
  openAppSettings,
  openBatterySettings,
  requestExactTiming,
  requestNotificationPermission,
  sendTestNotification,
  type PermissionState,
} from './platform';
import { afterSyncs, onSynced } from './sync';

/** Runs `read` now and on every return to the foreground. */
function useOnForeground(read: () => Promise<void>) {
  useEffect(() => {
    // Deferred so no state is set during the effect itself.
    const timer = setTimeout(() => void read(), 0);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void read();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [read]);
}

/**
 * The notification permission, read again on each return to the app since it
 * can only change in the system settings. Null until read.
 */
export function useNotificationPermission(): PermissionState | null {
  const [permission, setPermission] = useState<PermissionState | null>(null);
  const read = useCallback(async () => {
    try {
      setPermission(await notificationPermission());
    } catch (error) {
      console.warn('Notification permission could not be read', error);
    }
  }, []);
  useOnForeground(read);
  return permission;
}

/**
 * The permission and timing state with the actions around them. Actions never
 * throw: a failure sets `failed`, for the screen to show.
 */
export function useNotificationActions() {
  const { t } = useTranslation();
  // Keys are built at run time, so the typed i18next function is widened here.
  const translate = t as unknown as Translate;
  const [permission, setPermission] = useState<PermissionState | null>(null);
  const [exact, setExact] = useState<boolean | null>(null);
  const [scheduled, setScheduled] = useState<number | null>(null);
  // Set when the user refused the prompt here, since the state alone cannot tell.
  const [refused, setRefused] = useState(false);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [p, e, all] = await Promise.all([
        notificationPermission(),
        exactTimingAllowed(),
        getAllScheduledNotificationsAsync(),
      ]);
      setPermission(p);
      setExact(e);
      setScheduled(all.filter((n) => ID_PREFIXES.some((x) => n.identifier.startsWith(x))).length);
    } catch (error) {
      console.warn('Notification state could not be read', error);
    }
  }, []);

  useOnForeground(refresh);
  // The count changes only when a sync finishes, so read it then.
  useEffect(() => onSynced(() => void refresh()), [refresh]);

  const attempt = useCallback(async (action: () => Promise<void>) => {
    setFailed(false);
    try {
      await action();
    } catch (error) {
      console.warn('Notification action failed', error);
      setFailed(true);
    }
  }, []);

  /** Asks for permission if needed, then turns notifications on. */
  const turnOn = useCallback(
    () =>
      attempt(async () => {
        // The answer only changes the screen, which a screen reader would not notice.
        const say = (key: string) => AccessibilityInfo.announceForAccessibility(translate(key));
        const result = await requestNotificationPermission(translate);
        setPermission(result);
        setRefused(result !== 'granted');
        if (result !== 'granted') {
          say(result === 'blocked' ? 'notifications.blocked' : 'notifications.denied');
          return;
        }
        // In turn with the other changes: one that is being saved would turn them off again.
        const saved = await changePreferences((current) => ({ ...current, enabled: true }));
        if (!saved) throw new Error('Notifications could not be turned on');
        say('notifications.turnedOn');
        setExact(await exactTimingAllowed());
      }),
    [attempt, translate],
  );

  const allowExact = useCallback(
    () => attempt(async () => setExact(await requestExactTiming())),
    [attempt],
  );

  const sendTest = useCallback(
    (sound?: AlertSound) =>
      attempt(() =>
        afterSyncs(() =>
          sendTestNotification(translate, notificationColor(useSettings.getState().color), sound),
        ),
      ),
    [attempt, translate],
  );

  const openSettings = useCallback(() => attempt(openAppSettings), [attempt]);

  // Some Android builds lack the battery list; the app's own settings page
  // reaches the same switch there.
  const openBattery = useCallback(
    () => attempt(() => openBatterySettings().catch(() => openAppSettings())),
    [attempt],
  );

  return {
    permission,
    refused,
    exact,
    scheduled,
    failed,
    turnOn,
    allowExact,
    sendTest,
    openSettings,
    openBattery,
  };
}
