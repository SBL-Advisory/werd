import type { PrayerName } from '@/state/settings-types';

import type { PrayerTime } from './prayer-calculation';
import type { UpcomingPrayer } from './schedule';

export type ThreadRow =
  | { kind: 'time'; prayer: PrayerName; time: Date | null; passed: boolean }
  | { kind: 'now' }
  | { kind: 'next'; prayer: PrayerName; time: Date };

/**
 * The day's times in order as rows of a thread, with a row for now where it
 * falls among them. The next prayer takes the place of its own row. When it is
 * not one of today's rows (tomorrow's Fajr after Isha, or an Isha that falls
 * after midnight) it follows now.
 */
export function threadRows(
  times: PrayerTime[],
  next: UpcomingPrayer | null,
  now: Date,
): ThreadRow[] {
  const rows: ThreadRow[] = [];
  let nowAt = -1;
  let nextPlaced = false;
  for (const { prayer, time } of times) {
    const passed = !!time && time.getTime() <= now.getTime();
    if (nowAt < 0 && !!time && !passed) {
      nowAt = rows.length;
      rows.push({ kind: 'now' });
    }
    if (next && time && prayer === next.prayer && time.getTime() === next.time.getTime()) {
      rows.push({ kind: 'next', prayer, time });
      nextPlaced = true;
    } else {
      rows.push({ kind: 'time', prayer, time, passed });
    }
  }
  if (nowAt < 0) {
    nowAt = rows.length;
    rows.push({ kind: 'now' });
  }
  if (next && !nextPlaced) {
    rows.splice(nowAt + 1, 0, { kind: 'next', prayer: next.prayer, time: next.time });
  }
  return rows;
}
