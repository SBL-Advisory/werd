import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ErrorText } from '@/components/error-text';
import { placeLabel } from '@/features/location/place';
import { useZoneToAskAbout } from '@/features/location/use-phone-zone';
import { useAsyncAction } from '@/hooks/use-async-action';
import { inTurn } from '@/state/save-in-turn';
import { useSettings } from '@/state/settings-store';

import { deviceRegion } from '../domain/default-calculation';
import { keepMethod, methodToOffer } from '../domain/method-offer';
import { countryMethod } from '../domain/methods';

/**
 * Asks once whether to change the saved method when it does not fit the
 * location's country. It may have been a guess made before the location was
 * known, or the user may have moved. A saved method is never changed without
 * this answer. Shown on Home and Prayer, and an answer on one removes both.
 * Shows nothing when there is nothing to ask, or while it is not known whether
 * the place still holds: `TravelCard` asks that first, and the method depends on it.
 */
export function MethodOfferCard() {
  const { t } = useTranslation();
  const language = useSettings((s) => s.language);
  const location = useSettings((s) => s.location);
  const calculation = useSettings((s) => s.calculation);
  const keptMethods = useSettings((s) => s.keptMethods);
  const setSetting = useSettings((s) => s.setSetting);
  const setCalculation = useSettings((s) => s.setCalculation);
  const placeInDoubt = useZoneToAskAbout() !== null;
  const { busy, failed, run } = useAsyncAction();

  const countryCode = location?.countryCode;
  const offer = methodToOffer(
    calculation?.methodId,
    countryCode,
    countryMethod(deviceRegion()),
    keptMethods,
  );
  if (placeInDoubt || !offer || !calculation || !location || !countryCode) return null;

  const adjusted = Object.values(calculation.adjustmentsMinutes).some((minutes) => minutes !== 0);
  const names = {
    current: t(`methods.${calculation.methodId}`),
    suggested: t(`methods.${offer.method}`),
    place: placeLabel(location, language),
  };
  // With the newest settings, as a change made in the prayer settings may still be on its way.
  const change = () =>
    run(() =>
      inTurn(() => {
        const latest = useSettings.getState().calculation ?? calculation;
        return setCalculation({ ...latest, methodId: offer.method });
      }),
    );
  const keep = () =>
    run(() =>
      inTurn(() => {
        const kept = useSettings.getState().keptMethods;
        return setSetting('keptMethods', keepMethod(kept, countryCode, calculation.methodId));
      }),
    );

  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {t('methodOffer.title')}
      </AppText>
      <AppText>
        {offer.ofCountry ? t('methodOffer.body', names) : t('methodOffer.bodyGeneral', names)}
      </AppText>
      {adjusted ? <AppText color="muted">{t('methodOffer.adjusted')}</AppText> : null}
      <Button
        label={offer.ofCountry ? t('methodOffer.change') : t('methodOffer.changeGeneral', names)}
        disabled={busy}
        onPress={() => void change()}
      />
      <Button
        label={t('methodOffer.keep')}
        kind="secondary"
        disabled={busy}
        onPress={() => void keep()}
      />
      {failed ? <ErrorText>{t('common.saveFailed')}</ErrorText> : null}
    </Card>
  );
}
