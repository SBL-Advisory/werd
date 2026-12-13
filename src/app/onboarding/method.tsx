import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { MethodPicker } from '@/components/method-picker';
import { OptionRow } from '@/components/option-row';
import { Screen } from '@/components/screen';
import { defaultCalculation } from '@/features/prayer/domain/default-calculation';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useSettings } from '@/state/settings-store';
import type { CalculationSettings } from '@/state/settings-types';

export default function MethodStep() {
  const { t } = useTranslation();
  const router = useRouter();
  const saved = useSettings((s) => s.calculation);
  const setCalculation = useSettings((s) => s.setCalculation);
  const setSetting = useSettings((s) => s.setSetting);
  const suggestion = useMemo(() => defaultCalculation(), []);
  const [draft, setDraft] = useState<CalculationSettings>(saved ?? suggestion);
  const { busy, failed, run } = useAsyncAction();

  const finish = () =>
    run(async () => {
      await setCalculation(draft);
      await setSetting('onboarded', true);
      router.replace('/');
    });

  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {t('onboarding.methodTitle')}
      </AppText>
      <AppText color="muted">{t('onboarding.methodBody')}</AppText>
      <MethodPicker
        value={draft.methodId}
        suggested={suggestion.methodId}
        onChange={(methodId) => setDraft({ ...draft, methodId })}
      />
      <AppText variant="heading" accessibilityRole="header">
        {t('onboarding.asrTitle')}
      </AppText>
      {(['standard', 'hanafi'] as const).map((asr) => (
        <OptionRow
          key={asr}
          label={t(`asr.${asr}`)}
          selected={draft.asrMethod === asr}
          onPress={() => setDraft({ ...draft, asrMethod: asr })}
        />
      ))}
      {failed ? <AppText color="danger">{t('common.saveFailed')}</AppText> : null}
      <Button label={t('onboarding.finish')} busy={busy} onPress={() => void finish()} />
    </Screen>
  );
}
