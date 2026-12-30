import { FARD, timeOf, type DaysAround } from './clock';
import type { CollectionId } from './schema';

/** The part of the morning and evening list the time of day calls for. */
export type Suggestion = {
  list: CollectionId;
  moment: 'waking' | 'morning' | 'evening' | 'afterPrayer' | 'sleep';
};

/**
 * Minutes after a prayer time during which the after-prayer azkar are suggested.
 * Long enough for a congregation that waits before it prays: some start 20
 * minutes after the prayer time.
 */
export const AFTER_PRAYER_MINUTES = 40;
/** Minutes before Fajr from which the waking azkar are suggested. */
export const WAKING_MINUTES = 90;

/**
 * The list that fits the moment, from the prayer times around it:
 * - after-prayer azkar for a while after each of the five prayers;
 * - morning azkar from Fajr until Dhuhr, evening azkar from Asr until Isha;
 * - waking azkar in the hour and a half before Fajr;
 * - sleep azkar from Isha until the waking window.
 * Isha can fall after midnight, so last night's counts as much as today's.
 * Between Dhuhr and Asr nothing is suggested. The home card still links to
 * every list, so a suggestion never hides one.
 */
export function suggestList(
  now: Date,
  [yesterday, today, tomorrow]: DaysAround,
): Suggestion | null {
  const t = now.getTime();
  const minute = 60_000;
  const lastIsha = timeOf(yesterday, 'isha');
  for (const at of [lastIsha, ...FARD.map((prayer) => timeOf(today, prayer))]) {
    if (at !== null && t >= at && t < at + AFTER_PRAYER_MINUTES * minute) {
      return { list: 'after-prayer', moment: 'afterPrayer' };
    }
  }
  const fajr = timeOf(today, 'fajr');
  const dhuhr = timeOf(today, 'dhuhr');
  const asr = timeOf(today, 'asr');
  const isha = timeOf(today, 'isha');
  const nextFajr = timeOf(tomorrow, 'fajr');

  // Before the waking azkar: in a short night their window opens before Isha.
  const beforeLastIsha = lastIsha !== null && t < lastIsha;
  if (beforeLastIsha || (asr !== null && isha !== null && t >= asr && t < isha)) {
    return { list: 'morning-evening', moment: 'evening' };
  }
  const wakingBefore = (f: number | null) =>
    f !== null && t >= f - WAKING_MINUTES * minute && t < f;
  if (wakingBefore(fajr) || wakingBefore(nextFajr)) return { list: 'waking', moment: 'waking' };
  if (fajr !== null && dhuhr !== null && t >= fajr && t < dhuhr) {
    return { list: 'morning-evening', moment: 'morning' };
  }
  const sleepEnds = nextFajr !== null ? nextFajr - WAKING_MINUTES * minute : null;
  if (isha !== null && t >= isha && (sleepEnds === null || t < sleepEnds)) {
    return { list: 'sleep', moment: 'sleep' };
  }
  if (fajr !== null && t < fajr - WAKING_MINUTES * minute)
    return { list: 'sleep', moment: 'sleep' };
  return null;
}
