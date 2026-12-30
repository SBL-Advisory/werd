import { useHour24 } from '@/hooks/use-hour24';
import { useSettings } from '@/state/settings-store';

import { formatTime } from './domain/format';

/** Writes times of a time zone in the app's language, on the clock the phone is set to. */
export function useFormatTime(timeZone: string): (time: Date) => string {
  const language = useSettings((s) => s.language);
  const hour24 = useHour24();
  return (time) => formatTime(time, timeZone, language, hour24);
}
