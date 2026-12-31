import { suggestList, type Suggestion } from './domain/suggestion';
import { useAzkarClock } from './use-rounds';

/** The list the time of day calls for, or null when no time fits or there is no location. */
export function useAzkarSuggestion(now: Date): Suggestion | null {
  const { schedules } = useAzkarClock(now);
  return schedules && suggestList(now, schedules);
}
