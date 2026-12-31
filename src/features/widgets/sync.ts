import { DAILY_LISTS } from '@/features/azkar/domain/lists';
import type { CollectionId } from '@/features/azkar/domain/schema';
import { placeLabel } from '@/features/location/place';
import { adhanProvider, PRAYER_NAMES } from '@/features/prayer/domain/prayer-calculation';
import { readyI18n } from '@/i18n';
import { durationUnits } from '@/i18n/numbers';
import type {
  CalculationSettings,
  Language,
  PrayerName,
  UserLocation,
  WidgetDate,
} from '@/state/settings-types';
import type { AppColor } from '@/theme/app-color';
import type { ThemePreference } from '@/theme/theme';

import { WerdWidgets } from '../../../modules/werd-widgets';

import { widgetAppearance } from './domain/appearance';
import {
  buildAzkarSnapshot,
  type AzkarWidgetLabels,
  type AzkarWidgetList,
  type AzkarWidgetRound,
} from './domain/azkar-snapshot';
import { buildWidgetSnapshot, type WidgetLabels } from './domain/snapshot';

export type WidgetSyncInput = {
  location: UserLocation | null;
  calculation: CalculationSettings;
  hijriAdjustment: number;
  language: Language;
  /** Whether times are written on the 24-hour clock. */
  hour24: boolean;
  theme: ThemePreference;
  color: AppColor;
  widgetTransparency: number;
  widgetDate: WidgetDate;
  widgetSunrise: boolean;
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
    hour24: input.hour24,
    theme: input.theme,
    appearance: widgetAppearance(input.color, input.widgetTransparency),
    place: placeLabel(location, language),
    dateDisplay: input.widgetDate,
    showSunrise: input.widgetSunrise,
    names,
    labels,
    now: input.now ?? new Date(),
  });
  WerdWidgets.setSnapshot(JSON.stringify(snapshot));
}

export type AzkarWidgetSyncInput = {
  location: UserLocation | null;
  calculation: CalculationSettings;
  language: Language;
  theme: ThemePreference;
  color: AppColor;
  widgetTransparency: number;
  /** Each daily list's length and what was done in its rounds, the present one and the next. */
  progress: Record<CollectionId, { total: number; rounds: AzkarWidgetRound[] }>;
  now?: Date;
};

/**
 * Hands the azkar widgets the progress of the day's rounds and the coming days' suggestions,
 * and redraws them. Without a location the widgets still show the lists and
 * their progress, with nothing suggested.
 */
export async function syncAzkarWidgets(input: AzkarWidgetSyncInput): Promise<void> {
  if (!WerdWidgets) return;
  const { location, language } = input;
  const t = (await readyI18n(language)).getFixedT(language);
  const numbers = { done: '{done}', total: '{total}' };
  const labels: AzkarWidgetLabels = {
    choose: t('homeAzkar.choose'),
    allDone: t('azkar.allDone'),
    progress: t('azkar.progress', numbers),
    listsDone: t('widgets.listsDone', numbers),
  };
  const lists: AzkarWidgetList[] = DAILY_LISTS.map((id) => ({
    id,
    name: t(`azkar.lists.${id}`),
    ...input.progress[id],
  }));
  const snapshot = buildAzkarSnapshot({
    provider: adhanProvider,
    location,
    calculation: input.calculation,
    language,
    theme: input.theme,
    appearance: widgetAppearance(input.color, input.widgetTransparency),
    labels,
    titles: {
      waking: t('homeAzkar.now.waking'),
      morning: t('homeAzkar.now.morning'),
      evening: t('homeAzkar.now.evening'),
      afterPrayer: t('homeAzkar.now.afterPrayer'),
      sleep: t('homeAzkar.now.sleep'),
    },
    lists,
    now: input.now ?? new Date(),
  });
  WerdWidgets.setAzkarSnapshot(JSON.stringify(snapshot));
}
