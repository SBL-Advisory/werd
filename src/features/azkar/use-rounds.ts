import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { deviceTimeZone } from '@/features/location/device-location';
import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';
import { useCalculationSettings } from '@/features/prayer/use-prayer-day';
import { useSettings } from '@/state/settings-store';
import type { CalculationSettings, UserLocation } from '@/state/settings-types';

import { useAzkar } from './azkar-store';
import { azkarBundle } from './content';
import { azkarClock, type AzkarClock } from './domain/clock';
import { listItems, listProgress } from './domain/lists';
import { roundId, roundToOpen, type RoundSpan } from './domain/rounds';

/** The azkar clock of the saved place, or of the phone's zone without one. */
export function clockAt(
  now: Date,
  location: UserLocation | null,
  calculation: CalculationSettings,
): AzkarClock {
  const timeZone = location?.timeZone ?? deviceTimeZone();
  return azkarClock(adhanProvider, now, timeZone, location, calculation);
}

export function useAzkarClock(now: Date): AzkarClock {
  const location = useSettings((s) => s.location);
  const calculation = useCalculationSettings();
  return clockAt(now, location, calculation);
}

/** After this long outside the app, a list left half read is not being read any more. */
export const AWAY_MS = 30 * 60_000;

/** Whether leaving the round takes nothing from the reader: nothing counted, or all of it. */
function atRest(round: RoundSpan): boolean {
  const { progress, myWerd, favorites } = useAzkar.getState();
  const counts = progress[roundId(round)];
  if (!counts) return true;
  const items = listItems(azkarBundle(), round.listId, { myWerd, favorites });
  const { done, total } = listProgress(items, counts);
  return done === total;
}

/**
 * The round the reader counts in. Chosen when it opens, it does not change
 * while the azkar are read: not at midnight, nor when the next prayer comes
 * in. Only a reader left open and come back to moves on, once its round is
 * over and it was finished, not begun, or left for a while.
 */
export function useOpenRound(listId: string, asked?: { day?: string; part?: string }): RoundSpan {
  const location = useSettings((s) => s.location);
  const calculation = useCalculationSettings();
  const day = asked?.day;
  const part = asked?.part;
  const open = () => {
    const now = new Date();
    return roundToOpen(listId, now, clockAt(now, location, calculation), { day, part });
  };
  const [round, setRound] = useState(open);

  const back = useRef((_away: number) => {});
  useEffect(() => {
    back.current = (away) => {
      // The same round again while it is not over.
      if (away >= AWAY_MS || atRest(round)) setRound(open());
    };
  });
  useEffect(() => {
    let left: number | null = null;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') left ??= Date.now();
      if (state !== 'active' || left === null) return;
      back.current(Date.now() - left);
      left = null;
    });
    return () => subscription.remove();
  }, []);

  return round;
}
