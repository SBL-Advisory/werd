import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { MethodPicker } from '@/components/method-picker';
import { OptionRow } from '@/components/option-row';
import { HEADER_EDGES, Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { Stepper } from '@/components/stepper';
import { hijriSupported } from '@/features/calendar/domain/month';
import { HIJRI_ADJUSTMENT_LIMIT } from '@/features/prayer/domain/format';
import { HIGH_LATITUDE_RULES } from '@/features/prayer/domain/methods';
import { MAX_ADJUSTMENT_MINUTES, PRAYER_NAMES } from '@/features/prayer/domain/prayer-calculation';
import { useCalculationSettings, useSuggestedCalculation } from '@/features/prayer/use-prayer-day';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useSettings } from '@/state/settings-store';
import type { CalculationSettings, PrayerName } from '@/state/settings-types';

function signed(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

export default function PrayerSettings() {
  const { t } = useTranslation();
  const hijriAdjustment = useSettings((s) => s.hijriAdjustment);
  const setSetting = useSettings((s) => s.setSetting);
  const setCalculation = useSettings((s) => s.setCalculation);
  const current = useCalculationSettings();
  const suggestion = useSuggestedCalculation();
  const { failed, run } = useAsyncAction();

  useEffect(() => {
    if (failed) Alert.alert(t('common.saveFailed'));
  }, [failed, t]);

  const update = (change: Partial<CalculationSettings>) =>
    void run(() => setCalculation({ ...current, ...change }));

  const adjust = (prayer: PrayerName, minutes: number) =>
    update({ adjustmentsMinutes: { ...current.adjustmentsMinutes, [prayer]: minutes } });

  return (
    <Screen edges={HEADER_EDGES}>
      <Section title={t('settings.method')}>
        <MethodPicker
          value={current.methodId}
          suggested={suggestion.methodId}
          onChange={(methodId) => update({ methodId })}
        />
      </Section>

      <Section title={t('onboarding.asrTitle')}>
        {(['standard', 'hanafi'] as const).map((asr) => (
          <OptionRow
            key={asr}
            label={t(`asr.${asr}`)}
            selected={current.asrMethod === asr}
            onPress={() => update({ asrMethod: asr })}
          />
        ))}
      </Section>

      <Section title={t('prayerSettings.highLatitude')} body={t('prayerSettings.highLatitudeBody')}>
        {HIGH_LATITUDE_RULES.map((rule) => (
          <OptionRow
            key={rule}
            label={t(`highLatitudeRules.${rule}`)}
            selected={current.highLatitudeRule === rule}
            onPress={() => update({ highLatitudeRule: rule })}
          />
        ))}
      </Section>

      <Section
        title={t('prayerSettings.adjustments')}
        body={
          current.methodId === 'UmmAlQura' && hijriSupported()
            ? `${t('prayerSettings.adjustmentsBody')} ${t('prayerSettings.ramadanIsha')}`
            : t('prayerSettings.adjustmentsBody')
        }
      >
        {PRAYER_NAMES.map((prayer) => {
          const value = current.adjustmentsMinutes[prayer] ?? 0;
          return (
            <Stepper
              key={prayer}
              label={t(`prayers.${prayer}`)}
              value={value}
              min={-MAX_ADJUSTMENT_MINUTES}
              max={MAX_ADJUSTMENT_MINUTES}
              display={t('prayerSettings.minutes', { value: signed(value) })}
              onChange={(minutes) => adjust(prayer, minutes)}
            />
          );
        })}
      </Section>

      <Section title={t('prayerSettings.hijri')} body={t('prayerSettings.hijriBody')}>
        <Stepper
          label={t('prayerSettings.hijri')}
          value={hijriAdjustment}
          min={-HIJRI_ADJUSTMENT_LIMIT}
          max={HIJRI_ADJUSTMENT_LIMIT}
          display={t('prayerSettings.days', { value: signed(hijriAdjustment) })}
          onChange={(days) => void run(() => setSetting('hijriAdjustment', days))}
        />
      </Section>
    </Screen>
  );
}
