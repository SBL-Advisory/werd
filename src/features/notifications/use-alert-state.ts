import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useSettings } from '@/state/settings-store';

import {
  alertState,
  isMissing,
  limitedCategories,
  shownPrayers,
  type AlertState,
} from './domain/alert-state';
import type { AlertSound } from './domain/sounds';
import { usePhoneState, watchPhone } from './phone-state';

/**
 * Whether alerts will come, for every screen that says so: the saved settings
 * together with what the phone allows.
 */
export function useAlertState() {
  const phone = usePhoneState();
  const preferences = useSettings((s) => s.notifications);
  const hasLocation = useSettings((s) => s.location !== null);
  useEffect(watchPhone, []);
  return useMemo(
    () => ({
      ...phone,
      state: alertState(preferences, hasLocation, phone),
      hasLocation,
      /** What the user turned down in the phone's own settings, of the categories in use. */
      limited: limitedCategories(preferences, phone),
      prayers: shownPrayers(preferences, phone),
      isMissing: (sound: AlertSound) => isMissing(sound, phone.missing),
    }),
    [phone, preferences, hasLocation],
  );
}

const TEXT = {
  off: 'notifications.turnedOff',
  notAllowed: 'notifications.permissionOff',
  noLocation: 'notifications.needsLocation',
  category: 'notifications.someLimited',
  on: 'notifications.turnedOn',
} as const satisfies Record<Exclude<AlertState, 'unknown'>, string>;

/** The state in a few words, for a row that opens the notification settings. None until it is known. */
export function useAlertStateText(state: AlertState): string | undefined {
  const { t } = useTranslation();
  return state === 'unknown' ? undefined : t(TEXT[state]);
}
