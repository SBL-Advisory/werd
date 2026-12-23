import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useAzkar } from '@/features/azkar/azkar-store';
import { DAILY_LISTS } from '@/features/azkar/domain/lists';
import { useListsProgress } from '@/features/azkar/use-azkar';
import { deviceTimeZone } from '@/features/location/device-location';
import { useCalculationSettings } from '@/features/prayer/use-prayer-day';
import { calendarDateIn, dateKey } from '@/features/prayer/domain/zoned-date';
import { useSettings } from '@/state/settings-store';
import type { CalculationSettings, Language, UserLocation } from '@/state/settings-types';
import type { AppColor } from '@/theme/app-color';
import type { ThemePreference } from '@/theme/theme';

import { syncAzkarWidgets, syncWidgets } from './sync';

/** Counting taps come quickly; the azkar widget is redrawn once they pause. */
const AZKAR_SYNC_DELAY_MS = 1000;

/**
 * Refreshes the home screen widgets on launch, on every return to the
 * foreground and whenever something they show changes. Mounted once, at the
 * root. The daily background task refreshes the prayer widgets too.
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

  useEffect(() => {
    if (!onboarded) return;
    const sync = () => {
      syncWidgets({
        location,
        calculation,
        hijriAdjustment,
        language,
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
    theme,
    widgetDate,
    widgetSunrise,
    color,
    widgetTransparency,
  ]);

  useAzkarWidgetSync({
    onboarded,
    location,
    calculation,
    language,
    theme,
    color,
    widgetTransparency,
  });
}

function useAzkarWidgetSync({
  onboarded,
  location,
  calculation,
  language,
  theme,
  color,
  widgetTransparency,
}: {
  onboarded: boolean;
  location: UserLocation | null;
  calculation: CalculationSettings;
  language: Language;
  theme: ThemePreference;
  color: AppColor;
  widgetTransparency: number;
}): void {
  const loadedDay = useAzkar((s) => s.day);
  const progress = useListsProgress(DAILY_LISTS);
  // Changes only when a list's numbers do, not on every counted repetition.
  const progressKey = DAILY_LISTS.map((id) => {
    const p = progress[id];
    return p ? `${p.done}/${p.total}` : '-';
  }).join(',');
  const progressRef = useRef(progress);
  useEffect(() => {
    progressRef.current = progress;
  });

  useEffect(() => {
    if (!onboarded || !loadedDay) return;
    const sync = () => {
      // Just after midnight the store may still hold yesterday's counts:
      // wait for today's rather than show them as today's. The same moment
      // dates the snapshot, so midnight cannot pass between the two.
      const now = new Date();
      const today = dateKey(calendarDateIn(now, location?.timeZone ?? deviceTimeZone()));
      if (today !== loadedDay) return;
      syncAzkarWidgets({
        location,
        calculation,
        language,
        theme,
        color,
        widgetTransparency,
        progress: progressRef.current,
        now,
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
    loadedDay,
    progressKey,
    location,
    calculation,
    language,
    theme,
    color,
    widgetTransparency,
  ]);
}
