import type { DailySchedule } from '@/features/prayer/domain/prayer-calculation';
import type { PrayerName } from '@/state/settings-types';

import type { CollectionId } from './schema';

/** The part of the morning and evening list the time of day calls for. */
export type Suggestion = {
  list: CollectionId;
  moment: 'waking' | 'morning' | 'evening' | 'afterPrayer' | 'sleep';
};

/** Minutes after a prayer during which the after-prayer azkar are suggested. */
export const AFTER_PRAYER_MINUTES = 20;
/** Minutes before Fajr from which the waking azkar are suggested. */
export const WAKING_MINUTES = 90;

const FARD: readonly PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

function timeOf(schedule: DailySchedule, prayer: PrayerName): number | null {
  return schedule.times.find((t) => t.prayer === prayer)?.time?.getTime() ?? null;
}

/**
 * The list that fits the moment, from today's and tomorrow's prayer times:
 * - after-prayer azkar for a short while after each of the five prayers;
 * - waking azkar in the hour and a half before Fajr;
 * - morning azkar from Fajr until Dhuhr, evening azkar from Asr until Isha;
 * - sleep azkar from Isha until the waking window.
 * Between Dhuhr and Asr nothing is suggested. The home card still links to
 * every list, so a suggestion never hides one.
 */
export function suggestList(
  now: Date,
  today: DailySchedule,
  tomorrow: DailySchedule,
): Suggestion | null {
  const t = now.getTime();
  const minute = 60_000;
  for (const prayer of FARD) {
    const at = timeOf(today, prayer);
    if (at !== null && t >= at && t < at + AFTER_PRAYER_MINUTES * minute) {
      return { list: 'after-prayer', moment: 'afterPrayer' };
    }
  }
  const fajr = timeOf(today, 'fajr');
  const dhuhr = timeOf(today, 'dhuhr');
  const asr = timeOf(today, 'asr');
  const isha = timeOf(today, 'isha');
  const nextFajr = timeOf(tomorrow, 'fajr');

  const wakingBefore = (f: number | null) =>
    f !== null && t >= f - WAKING_MINUTES * minute && t < f;
  if (wakingBefore(fajr) || wakingBefore(nextFajr)) return { list: 'waking', moment: 'waking' };
  if (fajr !== null && dhuhr !== null && t >= fajr && t < dhuhr) {
    return { list: 'morning-evening', moment: 'morning' };
  }
  if (asr !== null && isha !== null && t >= asr && t < isha) {
    return { list: 'morning-evening', moment: 'evening' };
  }
  const sleepEnds = nextFajr !== null ? nextFajr - WAKING_MINUTES * minute : null;
  if (isha !== null && t >= isha && (sleepEnds === null || t < sleepEnds)) {
    return { list: 'sleep', moment: 'sleep' };
  }
  if (fajr !== null && t < fajr - WAKING_MINUTES * minute)
    return { list: 'sleep', moment: 'sleep' };
  return null;
}
