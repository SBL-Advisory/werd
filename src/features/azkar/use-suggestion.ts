import { useMemo } from 'react';

import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';
import type { PrayerDay } from '@/features/prayer/domain/schedule';
import { addDays } from '@/features/prayer/domain/zoned-date';
import { useCalculationSettings } from '@/features/prayer/use-prayer-day';
import { useSettings } from '@/state/settings-store';

import { suggestList, type Suggestion } from './domain/suggestion';

/** The list the time of day calls for, or null when no time fits or there is no location. */
export function useAzkarSuggestion(now: Date, day: PrayerDay | null): Suggestion | null {
  const location = useSettings((s) => s.location);
  const settings = useCalculationSettings();
  const year = day?.date.year;
  const month = day?.date.month;
  const dayOfMonth = day?.date.day;
  // Tomorrow's times change with the day, not with each minute's tick.
  const tomorrow = useMemo(
    () =>
      location && year !== undefined && month !== undefined && dayOfMonth !== undefined
        ? adhanProvider.daily(location, addDays({ year, month, day: dayOfMonth }, 1), settings)
        : null,
    [location, year, month, dayOfMonth, settings],
  );
  return day && tomorrow ? suggestList(now, day.schedule, tomorrow) : null;
}
