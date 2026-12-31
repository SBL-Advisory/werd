import { useCalendars } from 'expo-localization';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { uses24HourClock } from '@/i18n/clock';

function onReturn(changed: () => void): () => void {
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') changed();
  });
  return () => subscription.remove();
}

/**
 * Whether the phone is set to the 24-hour clock. It is read again on
 * every return to the app, and when expo-localization reports a change.
 */
export function useHour24(): boolean {
  useCalendars();
  return useSyncExternalStore(onReturn, uses24HourClock);
}
