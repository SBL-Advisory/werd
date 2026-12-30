import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { MethodPicker } from '@/components/method-picker';
import { OptionRow } from '@/components/option-row';
import { Screen } from '@/components/screen';
import { useSuggestedCalculation } from '@/features/prayer/use-prayer-day';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useSettings } from '@/state/settings-store';
import type { CalculationSettings } from '@/state/settings-types';

export default function MethodStep() {
  const { t } = useTranslation();
  const router = useRouter();
  const saved = useSettings((s) => s.calculation);
  const setCalculation = useSettings((s) => s.setCalculation);
  const suggestion = useSuggestedCalculation();
  // A position far from every city has no country, so it is no guide to a method either.
  const countryKnown = useSettings((s) => s.location?.countryCode != null);
  // Only what the user picked here, so a location that arrives late still changes the suggestion.
  const [picked, setPicked] = useState<Partial<CalculationSettings>>({});
  const shown = { ...(saved ?? suggestion), ...picked };
  const { busy, failed, run } = useAsyncAction();

  const next = () =>
    run(async () => {
      // Without a country the suggestion is a guess from the phone's region. Saved,
      // it would stay when a city is set; left unsaved, the country decides.
      if (countryKnown || saved || Object.keys(picked).length > 0) await setCalculation(shown);
      router.push('/onboarding/notifications');
    });

  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {t('onboarding.methodTitle')}
      </AppText>
      <AppText color="muted">{t('onboarding.methodBody')}</AppText>
      <MethodPicker
        value={shown.methodId}
        suggested={suggestion.methodId}
        onChange={(methodId) => setPicked({ ...picked, methodId })}
      />
      <AppText variant="heading" accessibilityRole="header">
        {t('onboarding.asrTitle')}
      </AppText>
      {(['standard', 'hanafi'] as const).map((asr) => (
        <OptionRow
          key={asr}
          label={t(`asr.${asr}`)}
          selected={shown.asrMethod === asr}
          onPress={() => setPicked({ ...picked, asrMethod: asr })}
        />
      ))}
      {failed ? <ErrorText>{t('common.saveFailed')}</ErrorText> : null}
      <Button label={t('onboarding.continue')} busy={busy} onPress={() => void next()} />
    </Screen>
  );
}
