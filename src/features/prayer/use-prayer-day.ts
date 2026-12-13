import { useMemo } from 'react';

import { useSettings } from '@/state/settings-store';
import type { CalculationSettings } from '@/state/settings-types';

import { defaultCalculation, deviceRegion } from './domain/default-calculation';
import { adhanProvider, type DailySchedule } from './domain/prayer-calculation';
import { prayerDay, type PrayerDay } from './domain/schedule';
import { addDays, calendarDateIn, dateKey } from './domain/zoned-date';

/** The suggested settings for the saved location's country, or the phone's region without one. */
export function useSuggestedCalculation(): CalculationSettings {
  const countryCode = useSettings((s) => s.location?.countryCode ?? null);
  return useMemo(() => defaultCalculation(countryCode ?? deviceRegion()), [countryCode]);
}

/** The saved calculation settings, or the suggestion before any are saved. */
export function useCalculationSettings(): CalculationSettings {
  const saved = useSettings((s) => s.calculation);
  const suggested = useSuggestedCalculation();
  return saved ?? suggested;
}

/** Today's prayer times at the saved location and the next prayer after `now`, or null without a location. */
export function usePrayerDay(now: Date): PrayerDay | null {
  const location = useSettings((s) => s.location);
  const settings = useCalculationSettings();
  const { year, month, day } = calendarDateIn(now, location?.timeZone ?? 'UTC');

  // Schedules depend only on the day, the place and the settings, so they are
  // calculated once a day rather than on every tick. prayerDay looks at
  // yesterday to the day after tomorrow.
  const schedules = useMemo(() => {
    const byKey = new Map<string, DailySchedule>();
    if (!location) return byKey;
    for (const offset of [-1, 0, 1, 2]) {
      const date = addDays({ year, month, day }, offset);
      byKey.set(dateKey(date), adhanProvider.daily(location, date, settings));
    }
    return byKey;
  }, [location, settings, year, month, day]);

  if (!location) return null;
  return prayerDay(
    adhanProvider,
    location,
    settings,
    now,
    (date) => schedules.get(dateKey(date)) ?? adhanProvider.daily(location, date, settings),
  );
}
