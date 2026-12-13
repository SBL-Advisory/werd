import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useCalculationSettings } from '@/features/prayer/use-prayer-day';
import { useSettings } from '@/state/settings-store';

import { syncWidgets } from './sync';

/**
 * Refreshes the home screen widgets on launch, on every return to the
 * foreground and whenever something they show changes. Mounted once, at the
 * root. The daily background task refreshes them too.
 */
export function useWidgetSync(): void {
  const onboarded = useSettings((s) => s.onboarded);
  const location = useSettings((s) => s.location);
  const language = useSettings((s) => s.language);
  const theme = useSettings((s) => s.theme);
  const hijriAdjustment = useSettings((s) => s.hijriAdjustment);
  const calculation = useCalculationSettings();

  useEffect(() => {
    if (!onboarded) return;
    const sync = () => {
      syncWidgets({ location, calculation, hijriAdjustment, language, theme }).catch(
        (error: unknown) => console.warn('Widget sync failed', error),
      );
    };
    sync();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => subscription.remove();
  }, [onboarded, location, calculation, hijriAdjustment, language, theme]);
}
