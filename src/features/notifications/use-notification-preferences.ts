import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AppState } from 'react-native';

import { useSettings } from '@/state/settings-store';

import { changePreferences, type PreferencesChange } from './change-preferences';
import type { NotificationPreferences } from './domain/preferences';
import { soundsIn } from './domain/sounds';
import { missingSounds } from './platform';

/** The saved notification preferences, and how to change them. */
export function useNotificationPreferences() {
  const { t } = useTranslation();
  const preferences = useSettings((s) => s.notifications);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    if (saveFailed) Alert.alert(t('common.saveFailed'));
  }, [saveFailed, t]);

  const update = useCallback((change: PreferencesChange) => {
    void changePreferences(change).then((saved) => setSaveFailed(!saved));
  }, []);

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
