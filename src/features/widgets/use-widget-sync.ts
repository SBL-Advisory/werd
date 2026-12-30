import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAzkar } from '@/features/azkar/azkar-store';
import { azkarBundle } from '@/features/azkar/content';
import type { AzkarClock } from '@/features/azkar/domain/clock';
import { DAILY_LISTS, listItems, listProgress, type Progress } from '@/features/azkar/domain/lists';
import { roundAfter, roundAt, roundId } from '@/features/azkar/domain/rounds';
import { clockAt, useAzkarClock } from '@/features/azkar/use-rounds';
import { useCalculationSettings } from '@/features/prayer/use-prayer-day';
import { useHour24 } from '@/hooks/use-hour24';
import { useSettings } from '@/state/settings-store';

import { syncAzkarWidgets, syncWidgets, type AzkarWidgetSyncInput } from './sync';

/** Counting taps come quickly; the azkar widget is redrawn once they pause. */
const AZKAR_SYNC_DELAY_MS = 1000;

/**
 * Refreshes the prayer widgets on launch, on every return to the
 * foreground and whenever something they show changes. Mounted once, at the
 * root. The daily background task refreshes them too.
 */
export function useWidgetSync(): void {
  const onboarded = useSettings((s) => s.onboarded);
  const location = useSettings((s) => s.location);
  const language = useSettings((s) => s.language);
  const theme = useSettings((s) => s.theme);
  const hijriAdjustment = useSettings((s) => s.hijriAdjustment);
  const widgetDate = useSettings((s) => s.widgetDate);
  const widgetSunrise = useSettings((s) => s.widgetSunrise);
  const color = useSettings((s) => s.color);
  const widgetTransparency = useSettings((s) => s.widgetTransparency);
  const calculation = useCalculationSettings();
  const hour24 = useHour24();

  useEffect(() => {
    if (!onboarded) return;
    const sync = () => {
      syncWidgets({
        location,
        calculation,
        hijriAdjustment,
        language,
        hour24,
        theme,
        widgetDate,
        widgetSunrise,
        color,
        widgetTransparency,
      }).catch((error: unknown) => console.warn('Widget sync failed', error));
    };
    sync();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => subscription.remove();
  }, [
    onboarded,
    location,
    calculation,
    hijriAdjustment,
    language,
    hour24,
    theme,
    widgetDate,
    widgetSunrise,
    color,
    widgetTransparency,
  ]);
}

/** Every daily list's length and what was done in its present round and the next. */
function dailyProgress(
  counts: Record<string, Progress>,
  now: Date,
  clock: AzkarClock,
): AzkarWidgetSyncInput['progress'] {
  return Object.fromEntries(
    DAILY_LISTS.map((id) => {
      const items = listItems(azkarBundle(), id, { myWerd: [], favorites: [] });
      const present = roundAt(id, now, clock);
      // A reminder can open the next round before it starts, and the widget may
      // reach that round without the app being opened again.
      const rounds = [present, roundAfter(present, clock)].map((round) => ({
        from: round.start,
        until: round.end,
        done: listProgress(items, counts[roundId(round)] ?? {}).done,
      }));
      return [id, { total: items.length, rounds: rounds.filter((r) => r.done > 0) }];
    }),
  ) as AzkarWidgetSyncInput['progress'];
}

/**
 * Keeps the azkar widgets' counts and suggestions current. Mounted once, in a
 * leaf of the root: it looks at the clock each minute.
 */
export function useAzkarWidgetSync(now: Date): void {
  const onboarded = useSettings((s) => s.onboarded);
  const location = useSettings((s) => s.location);
  const language = useSettings((s) => s.language);
  const theme = useSettings((s) => s.theme);
  const color = useSettings((s) => s.color);
  const widgetTransparency = useSettings((s) => s.widgetTransparency);
  const calculation = useCalculationSettings();
  const clock = useAzkarClock(now);
  const loaded = useAzkar((s) => s.loaded);
  // Changes only when a zikr is finished or a round ends, not on every counted repetition.
  const progressKey = useAzkar((s) => JSON.stringify(dailyProgress(s.progress, now, clock)));

  useEffect(() => {
    if (!onboarded || !loaded) return;
    const sync = () => {
      // One moment for the rounds and the suggestions, so they cannot disagree.
      const at = new Date();
      syncAzkarWidgets({
        location,
        calculation,
        language,
        theme,
        color,
        widgetTransparency,
        progress: dailyProgress(
          useAzkar.getState().progress,
          at,
          clockAt(at, location, calculation),
        ),
        now: at,
      }).catch((error: unknown) => console.warn('Azkar widget sync failed', error));
    };
    let timer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
      timer = null;
      sync();
    }, AZKAR_SYNC_DELAY_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        sync();
      } else if (timer) {
        // Timers stop while the app is in the background: send the last
        // counts now, or the widget would miss them until the app is opened.
        clearTimeout(timer);
        timer = null;
        sync();
      }
    });
    return () => {
      if (timer) clearTimeout(timer);
      subscription.remove();
    };
  }, [
    onboarded,
    loaded,
    progressKey,
    location,
    calculation,
    language,
    theme,
    color,
    widgetTransparency,
  ]);
}
