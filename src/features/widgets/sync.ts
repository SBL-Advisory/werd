import { placeLabel } from '@/features/location/place';
import { adhanProvider, PRAYER_NAMES } from '@/features/prayer/domain/prayer-calculation';
import { readyI18n } from '@/i18n';
import { durationUnits } from '@/i18n/numbers';
import type {
  CalculationSettings,
  Language,
  PrayerName,
  UserLocation,
} from '@/state/settings-types';
import type { ThemePreference } from '@/theme/theme';

import { WerdWidgets } from '../../../modules/werd-widgets';

import { buildWidgetSnapshot, type WidgetLabels } from './domain/snapshot';

export type WidgetSyncInput = {
  location: UserLocation | null;
  calculation: CalculationSettings;
  hijriAdjustment: number;
  language: Language;
  theme: ThemePreference;
  now?: Date;
};

/**
 * Hands the coming days' prayer times to the home screen widgets and redraws
 * them. Does nothing where there are no widgets (iOS for now, tests). Without
 * a location the widgets are cleared and ask for one.
 */
export async function syncWidgets(input: WidgetSyncInput): Promise<void> {
  if (!WerdWidgets) return;
  const { location, language } = input;
  if (!location) {
    WerdWidgets.setSnapshot(null);
    return;
  }
  const t = (await readyI18n(language)).getFixedT(language);
  const names = Object.fromEntries(
    PRAYER_NAMES.map((prayer) => [prayer, t(`prayers.${prayer}`)]),
  ) as Record<PrayerName, string>;
  const [hourUnit, minuteUnit] = durationUnits(language);
  const labels: WidgetLabels = {
    next: t('prayer.next'),
    until: t('prayer.inShort', { duration: '{d}' }),
    since: t('widgets.since', { duration: '{d}' }),
    lessThanMinute: t('prayer.lessThanMinute'),
    hourUnit,
    minuteUnit,
    passed: t('widgets.passed'),
    now: t('widgets.now'),
    stale: t('widgets.stale'),
  };
  const snapshot = buildWidgetSnapshot({
    provider: adhanProvider,
    location,
    calculation: input.calculation,
    hijriAdjustment: input.hijriAdjustment,
    language,
    theme: input.theme,
    place: placeLabel(location, language),
    names,
    labels,
    now: input.now ?? new Date(),
  });
  WerdWidgets.setSnapshot(JSON.stringify(snapshot));
}
