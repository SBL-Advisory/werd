import { getAllScheduledNotificationsAsync } from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';

import { useSettings } from '@/state/settings-store';

import { changePreferences } from './change-preferences';
import { notificationColor, type Translate } from './domain/content';
import { isPlannedId } from './domain/plan';
import type { AlertSound } from './domain/sounds';
import { awaitPermission, learn, stopAwaitingPermission } from './phone-state';
import {
  exactTimingAllowed,
  openAppSettings,
  openBatterySettings,
  requestExactTiming,
  requestNotificationPermission,
  sendTestNotification,
} from './platform';
import { afterSyncs, onSynced } from './sync';

/** Where on a screen an action was started, so that its failure is shown there. */
export type ActionPlace = 'top' | 'permission' | 'exact' | 'battery' | 'unused' | 'test';

export type ActionFailure = {
  place: ActionPlace;
  text: 'notifications.actionFailed' | 'notifications.testHidden';
};

/**
 * The actions around notifications. They never throw: a failure sets
 * `failure`, for the screen to show with `FailureNote` beside the button, and
 * is read out.
 */
export function useNotificationActions() {
  const { t } = useTranslation();
  // Keys are built at run time, so the typed i18next function is widened here.
  const translate = t as unknown as Translate;
  // Set when the user refused the prompt here, since the state alone cannot tell.
  const [refused, setRefused] = useState<ActionPlace | null>(null);
  const [failure, setFailure] = useState<ActionFailure | null>(null);

  const attempt = useCallback(
    async (place: ActionPlace, action: () => Promise<ActionFailure['text'] | void>) => {
      setFailure(null);
      let text: ActionFailure['text'] | void;
      try {
        text = await action();
      } catch (error) {
        console.warn('Notification action failed', error);
        text = 'notifications.actionFailed';
      }
      if (!text) return;
      setFailure({ place, text });
      AccessibilityInfo.announceForAccessibility(t(text));
    },
    [t],
  );

  /** Asks for permission if needed, then turns notifications on. */
  const turnOn = useCallback(
    (place: ActionPlace = 'top') =>
      attempt(place, async () => {
        // The answer only changes the screen, which a screen reader would not notice.
        const say = (key: string) => AccessibilityInfo.announceForAccessibility(translate(key));
        const result = await requestNotificationPermission(translate);
        if (result === 'granted') stopAwaitingPermission();
        else awaitPermission();
        learn({ permission: result });
        setRefused(result === 'granted' ? null : place);
        if (result !== 'granted') {
          say(result === 'blocked' ? 'notifications.blocked' : 'notifications.denied');
          return;
        }
        // In turn with the other changes: one that is being saved would turn them off again.
        const saved = await changePreferences((current) => ({ ...current, enabled: true }));
        if (!saved) throw new Error('Notifications could not be turned on');
        say('notifications.turnedOn');
        learn({ exact: await exactTimingAllowed() });
      }),
    [attempt, translate],
  );

  const allowExact = useCallback(
    () => attempt('exact', async () => learn({ exact: await requestExactTiming() })),
    [attempt],
  );

  const sendTest = useCallback(
    (sound: AlertSound) =>
      attempt('test', async () => {
        const result = await afterSyncs(() =>
          sendTestNotification(translate, notificationColor(useSettings.getState().color), sound),
        );
        if (result === 'hidden') return 'notifications.testHidden';
      }),
    [attempt, translate],
  );

  const openSettings = useCallback(
    (place: ActionPlace) => attempt(place, openAppSettings),
    [attempt],
  );

  // Some Android builds lack the battery list; the app's own settings page
  // reaches the same switch there.
  const openBattery = useCallback(
    () => attempt('battery', () => openBatterySettings().catch(() => openAppSettings())),
    [attempt],
  );

  return { refused, failure, turnOn, allowExact, sendTest, openSettings, openBattery };
}

/** How many alerts are scheduled, read again after each sync. Null until read. */
export function useScheduledCount(): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let latest = 0;
    const read = async () => {
      const turn = ++latest;
      try {
        const all = await getAllScheduledNotificationsAsync();
        if (turn === latest) setCount(all.filter((n) => isPlannedId(n.identifier)).length);
      } catch (error) {
        console.warn('The scheduled notifications could not be read', error);
      }
    };
    void read();
    const unsubscribe = onSynced(() => void read());
    return () => {
      latest = -1;
      unsubscribe();
    };
  }, []);
  return count;
}
