import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useSettings } from '@/state/settings-store';

import { readsDifferently } from '../phone-zone';
import { placeLabel } from '../place';
import { usePhoneTimeZone } from '../use-phone-zone';

/**
 * Keeps the place and shows its times on the phone's clock, for a phone whose
 * time zone rules are out of date: the user has then set another zone by hand.
 * Only in the settings: on a journey it would show the old place's times on the
 * new clock. Shows nothing while the two clocks read the same.
 */
export function PhoneZoneChoice() {
  const { t } = useTranslation();
  const phoneZone = usePhoneTimeZone();
  const language = useSettings((s) => s.language);
  const location = useSettings((s) => s.location);
  const setLocation = useSettings((s) => s.setLocation);
  const { busy, failed, run } = useAsyncAction();
  if (!location || !readsDifferently(location, phoneZone)) return null;

  const use = () =>
    run(() => setLocation({ ...location, timeZone: phoneZone, phoneTimeZone: phoneZone }));

  return (
    <>
      <AppText variant="small" color="muted">
        {t('travel.phoneZoneBody', { zone: phoneZone, place: placeLabel(location, language) })}
      </AppText>
      <Button
        label={t('travel.usePhoneZone')}
        kind="secondary"
        disabled={busy}
        onPress={() => void use()}
      />
      {failed ? <ErrorText>{t('common.saveFailed')}</ErrorText> : null}
    </>
  );
}
