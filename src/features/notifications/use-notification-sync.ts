import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useCalculationSettings } from '@/features/prayer/use-prayer-day';
import { useHour24 } from '@/hooks/use-hour24';
import { useSettings } from '@/state/settings-store';

import { registerTopUp } from './background-task';
import { syncNotifications } from './sync';

/**
 * Reschedules on launch, on every return to the foreground and whenever a
 * setting that changes the notifications changes: location, calculation,
 * notification preferences, language, colour or the phone's 12 or 24-hour clock.
 * Mounted once, at the root.
 */
export function useNotificationSync(): void {
  const onboarded = useSettings((s) => s.onboarded);
  const location = useSettings((s) => s.location);
  const language = useSettings((s) => s.language);
  const color = useSettings((s) => s.color);
  const preferences = useSettings((s) => s.notifications);
  const calculation = useCalculationSettings();
  const hour24 = useHour24();

  useEffect(() => {
    if (!onboarded) return;
    const sync = () => {
      syncNotifications({ location, calculation, preferences, language, hour24, color }).catch(
        (error: unknown) => console.warn('Notification sync failed', error),
      );
    };
    sync();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => subscription.remove();
  }, [onboarded, location, calculation, preferences, language, hour24, color]);

  useEffect(() => {
    if (!onboarded) return;
    registerTopUp().catch((error: unknown) =>
      console.warn('Background top-up could not be registered', error),
    );
  }, [onboarded]);
}
