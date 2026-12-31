import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Linking } from 'react-native';

import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { useAppReturns } from '@/hooks/use-app-returns';
import { useSettings } from '@/state/settings-store';

import { failureIsOver, getDeviceLocation, type DeviceLocationFailure } from './device-location';
import { placeLabel } from './place';

export type LocateStatus = 'idle' | 'locating' | DeviceLocationFailure | 'saveFailed';

/**
 * Reads the device location and saves it, tracking progress and failure for the
 * screen. A place chosen in the meantime, here or on another screen, counts:
 * the position that comes after it is dropped, and so is an older failure.
 */
export function useDeviceLocate() {
  const { t } = useTranslation();
  const setLocation = useSettings((s) => s.setLocation);
  const revision = useSettings((s) => s.locationRevision);
  const returns = useAppReturns();
  const [attempt, setAttempt] = useState<{ status: LocateStatus; revision: number }>({
    status: 'idle',
    revision,
  });
  const latest = useRef(0);
  const status = attempt.revision === revision ? attempt.status : 'idle';

  const locate = async () => {
    const run = ++latest.current;
    const before = useSettings.getState().locationRevision;
    setAttempt({ status: 'locating', revision: before });
    const result = await getDeviceLocation();
    if (run !== latest.current || useSettings.getState().locationRevision !== before) return;
    if (!result.ok) {
      setAttempt({ status: result.reason, revision: before });
      return;
    }
    const saving = setLocation(result.location);
    const saved = useSettings.getState();
    try {
      await saving;
      // The screen only shows it, which a screen reader would not notice.
      AccessibilityInfo.announceForAccessibility(
        `${t('onboarding.locationSaved')}. ${placeLabel(result.location, saved.language)}`,
      );
    } catch (error) {
      console.error('Saving the location failed', error);
      if (run !== latest.current) return;
      setAttempt({ status: 'saveFailed', revision: saved.locationRevision });
    }
  };

  /** Stops waiting for the position: the user chooses the place by hand. */
  const cancel = () => {
    latest.current++;
    setAttempt({ status: 'idle', revision });
  };

  // What stopped the lookup may have been put right in the system settings.
  useEffect(() => {
    if (returns === 0 || status === 'idle' || status === 'locating' || status === 'saveFailed') {
      return;
    }
    let active = true;
    void failureIsOver(status).then((over) => {
      if (active && over) setAttempt((a) => ({ ...a, status: 'idle' }));
    });
    return () => {
      active = false;
    };
  }, [returns, status]);

  return { status, locate: () => void locate(), cancel };
}

const MESSAGE_KEYS = {
  denied: 'onboarding.locationDenied',
  blocked: 'onboarding.locationBlocked',
  servicesOff: 'onboarding.locationServicesOff',
  unavailable: 'onboarding.locationFailed',
  saveFailed: 'common.saveFailed',
} as const;

/** Explains a failed lookup. When the system will not ask again, offers its settings page. */
export function LocateMessage({ status }: { status: LocateStatus }) {
  const { t } = useTranslation();
  if (status === 'idle' || status === 'locating') return null;
  return (
    <>
      <ErrorText>{t(MESSAGE_KEYS[status])}</ErrorText>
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
