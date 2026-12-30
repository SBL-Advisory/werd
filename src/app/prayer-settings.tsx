import { useTranslation } from 'react-i18next';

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
import { daysWords, durationWords } from '@/i18n/numbers';
import { saveInTurn } from '@/state/save-in-turn';
import { useSettings } from '@/state/settings-store';
import type { CalculationSettings, PrayerName } from '@/state/settings-types';

function signed(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

export default function PrayerSettings() {
  const { t } = useTranslation();
  const language = useSettings((s) => s.language);
  const hijriAdjustment = useSettings((s) => s.hijriAdjustment);
  const setSetting = useSettings((s) => s.setSetting);
  const setCalculation = useSettings((s) => s.setCalculation);
  const current = useCalculationSettings();
  const suggestion = useSuggestedCalculation();

  /** Changes part of the settings, keeping what other changes on this page have saved meanwhile. */
  const update = (change: (latest: CalculationSettings) => Partial<CalculationSettings>) =>
    saveInTurn(() => {
      const latest = useSettings.getState().calculation ?? suggestion;
      return setCalculation({ ...latest, ...change(latest) });
    });

  const adjust = (prayer: PrayerName, minutes: number) =>
    update((latest) => ({
      adjustmentsMinutes: { ...latest.adjustmentsMinutes, [prayer]: minutes },
    }));

  const spoken = (value: number, amount: string) =>
    value === 0
      ? t('prayerSettings.unchanged')
      : t(value > 0 ? 'prayerSettings.added' : 'prayerSettings.removed', { amount });

  return (
    <Screen edges={HEADER_EDGES}>
      <Section title={t('settings.method')}>
        <MethodPicker
          value={current.methodId}
          suggested={suggestion.methodId}
          onChange={(methodId) => void update(() => ({ methodId }))}
        />
      </Section>

      <Section title={t('onboarding.asrTitle')}>
        {(['standard', 'hanafi'] as const).map((asr) => (
          <OptionRow
            key={asr}
            label={t(`asr.${asr}`)}
            selected={current.asrMethod === asr}
            onPress={() => void update(() => ({ asrMethod: asr }))}
          />
        ))}
      </Section>

      <Section title={t('prayerSettings.highLatitude')} body={t('prayerSettings.highLatitudeBody')}>
        {HIGH_LATITUDE_RULES.map((rule) => (
          <OptionRow
            key={rule}
            label={t(`highLatitudeRules.${rule}`)}
            selected={current.highLatitudeRule === rule}
            onPress={() => void update(() => ({ highLatitudeRule: rule }))}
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
        {PRAYER_NAMES.map((prayer) => (
          <Stepper
            key={prayer}
            id={`adjustment-${prayer}`}
            label={t(`prayers.${prayer}`)}
            value={current.adjustmentsMinutes[prayer] ?? 0}
            min={-MAX_ADJUSTMENT_MINUTES}
            max={MAX_ADJUSTMENT_MINUTES}
            display={(minutes) => t('prayerSettings.minutes', { value: signed(minutes) })}
            spoken={(minutes) => spoken(minutes, durationWords(0, Math.abs(minutes), language))}
            onChange={(minutes) => adjust(prayer, minutes)}
          />
        ))}
      </Section>

      <Section title={t('prayerSettings.hijri')} body={t('prayerSettings.hijriBody')}>
        <Stepper
          id="hijriAdjustment"
          label={t('prayerSettings.hijri')}
          value={hijriAdjustment}
          min={-HIJRI_ADJUSTMENT_LIMIT}
          max={HIJRI_ADJUSTMENT_LIMIT}
          display={(days) => t('prayerSettings.days', { value: signed(days) })}
          spoken={(days) => spoken(days, daysWords(Math.abs(days), language))}
          onChange={(days) => saveInTurn(() => setSetting('hijriAdjustment', days))}
        />
      </Section>
    </Screen>
  );
}
