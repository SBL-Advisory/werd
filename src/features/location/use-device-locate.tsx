import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { useSettings } from '@/state/settings-store';

import { getDeviceLocation, type DeviceLocationFailure } from './device-location';

export type LocateStatus = 'idle' | 'locating' | DeviceLocationFailure | 'saveFailed';

/** Reads the device location and saves it, tracking progress and failure for the screen. */
export function useDeviceLocate() {
  const { t } = useTranslation();
  const setLocation = useSettings((s) => s.setLocation);
  const [status, setStatus] = useState<LocateStatus>('idle');

  const locate = async () => {
    setStatus('locating');
    const result = await getDeviceLocation(t('onboarding.currentLocation'));
    if (!result.ok) {
      setStatus(result.reason);
      return;
    }
    try {
      await setLocation(result.location);
      setStatus('idle');
    } catch (error) {
      console.error('Saving the location failed', error);
      setStatus('saveFailed');
    }
  };

  return { status, locate: () => void locate() };
}

const MESSAGE_KEYS = {
  denied: 'onboarding.locationDenied',
  blocked: 'onboarding.locationBlocked',
  unavailable: 'onboarding.locationFailed',
  saveFailed: 'common.saveFailed',
} as const;

/** Explains a failed lookup. When the system will not ask again, offers its settings page. */
export function LocateMessage({ status }: { status: LocateStatus }) {
  const { t } = useTranslation();
  if (status === 'idle' || status === 'locating') return null;
  return (
    <>
      <AppText color="danger" accessibilityLiveRegion="polite">
        {t(MESSAGE_KEYS[status])}
      </AppText>
      {status === 'blocked' ? (
        <Button
          label={t('onboarding.openSystemSettings')}
          kind="secondary"
          onPress={() => void Linking.openSettings()}
        />
      ) : null}
    </>
  );
}
