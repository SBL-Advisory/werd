import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import { showMessage } from '@/components/show-message';
import { useSettings } from '@/state/settings-store';

import { changePreferences, type PreferencesChange } from './change-preferences';
import type { NotificationPreferences } from './domain/preferences';
import { soundsIn } from './domain/sounds';
import { missingSounds } from './platform';

/** The saved notification preferences, and how to change them. */
export function useNotificationPreferences() {
  const { t } = useTranslation();
  const preferences = useSettings((s) => s.notifications);

  /** Saves a change, and says so when that fails. Resolves to whether it was saved. */
  const update = useCallback(
    async (change: PreferencesChange): Promise<boolean> => {
      const saved = await changePreferences(change);
      if (!saved) showMessage(t('common.saveFailed'));
      return saved;
    },
    [t],
  );

  return { preferences, update };
}

/** The addresses of chosen sounds that are gone, checked again on each return to the app. */
export function useMissingSounds(preferences: NotificationPreferences): Set<string> {
  const [missing, setMissing] = useState<Set<string>>(new Set());
  useEffect(() => {
    let current = true;
    const read = () => {
      missingSounds(soundsIn(preferences)).then(
        (found) => {
          if (current) setMissing(found);
        },
        (error: unknown) => console.warn('Sounds could not be checked', error),
      );
    };
    read();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') read();
    });
    return () => {
      current = false;
      subscription.remove();
    };
  }, [preferences]);
  return missing;
}
