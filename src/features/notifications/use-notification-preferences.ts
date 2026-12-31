import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { showMessage } from '@/components/show-message';
import { useSettings } from '@/state/settings-store';

import { changePreferences, type PreferencesChange } from './change-preferences';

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
