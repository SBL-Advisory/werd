import { useTranslation } from 'react-i18next';

import { Stepper } from '@/components/stepper';
import { HIJRI_ADJUSTMENT_LIMIT } from '@/features/prayer/domain/format';
import { adjustmentWords } from '@/i18n/adjustment-words';
import { adjustmentText, daysWords } from '@/i18n/numbers';
import { saveInTurn } from '@/state/save-in-turn';
import { useSettings } from '@/state/settings-store';

/**
 * Moves the Hijri date by whole days. In the calendar and in the settings, with one id, since both
 * change one setting. `bare` is for use inside a card.
 */
export function HijriStepper({ bare }: { bare?: boolean }) {
  const { t } = useTranslation();
  const language = useSettings((s) => s.language);
  const adjustment = useSettings((s) => s.hijriAdjustment);
  const setSetting = useSettings((s) => s.setSetting);

  return (
    <Stepper
      id="hijriAdjustment"
      bare={bare}
      label={t('prayerSettings.hijri')}
      value={adjustment}
      min={-HIJRI_ADJUSTMENT_LIMIT}
      max={HIJRI_ADJUSTMENT_LIMIT}
      display={(days) => t('prayerSettings.days', { value: adjustmentText(days, language) })}
      spoken={(days) => adjustmentWords(days, daysWords(Math.abs(days), language))}
      onChange={(days) => saveInTurn(() => setSetting('hijriAdjustment', days))}
    />
  );
}
