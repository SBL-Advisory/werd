import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Share } from 'react-native';

import { showMessage } from '@/components/show-message';
import { deviceTimeZone } from '@/features/location/device-location';
import { calendarDateIn, dateKey } from '@/features/prayer/domain/zoned-date';
import { useNow } from '@/hooks/use-now';
import { useSettings } from '@/state/settings-store';

import { useAzkar } from './azkar-store';
import { azkarBundle } from './content';
import { listItems, listProgress } from './domain/lists';
import type { Zikr } from './domain/schema';
import { shareText, targetCount } from './domain/text';

/** Today in the location's zone, or the phone's without a location. Progress belongs to it. */
export function useAzkarDay() {
  const now = useNow();
  const timeZone = useSettings((s) => s.location?.timeZone) ?? deviceTimeZone();
  const today = calendarDateIn(now, timeZone);
  const key = dateKey(today);
  const loaded = useAzkar((s) => s.day);
  const load = useAzkar((s) => s.load);
  useEffect(() => {
    if (loaded === key) return;
    load(today).catch((error: unknown) =>
      console.warn('Azkar progress could not be loaded', error),
    );
    // Reloads when the day changes or the database is attached again, not on every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, loaded, load]);
}

/** The azkar of a list with today's counts for it. */
export function useAzkarList(listId: string) {
  const myWerd = useAzkar((s) => s.myWerd);
  const favorites = useAzkar((s) => s.favorites);
  const progress = useAzkar((s) => s.progress[listId]);
  const items = useMemo(
    () => listItems(azkarBundle(), listId, { myWerd, favorites }),
    [listId, myWerd, favorites],
  );
  const counts = useMemo(() => progress ?? {}, [progress]);
  return { items, counts, ...listProgress(items, counts) };
}

/** Progress of several lists at once, for the overview screens. */
export function useListsProgress(listIds: readonly string[]) {
  const myWerd = useAzkar((s) => s.myWerd);
  const favorites = useAzkar((s) => s.favorites);
  const progress = useAzkar((s) => s.progress);
  return useMemo(
    () =>
      Object.fromEntries(
        listIds.map((id) => {
          const items = listItems(azkarBundle(), id, { myWerd, favorites });
          return [id, listProgress(items, progress[id] ?? {})];
        }),
      ) as Record<string, { done: number; total: number }>,
    [listIds, myWerd, favorites, progress],
  );
}

/** The card actions. Failures are shown, never swallowed. */
export function useZikrActions(listId: string) {
  const { t } = useTranslation();
  const language = useSettings((s) => s.language);
  const count = useAzkar((s) => s.count);
  const toggleFavorite = useAzkar((s) => s.toggleFavorite);
  const setMyWerd = useAzkar((s) => s.setMyWerd);

  const fail = useCallback(
    (error: unknown) => {
      console.warn('Azkar action failed', error);
      showMessage(t('azkar.actionFailed'));
    },
    [t],
  );

  return useMemo(
    () => ({
      count: (zikr: Zikr) => count(listId, zikr.id, targetCount(zikr)),
      favorite: (zikr: Zikr) => {
        toggleFavorite(zikr.id).catch(fail);
      },
      werd: (zikr: Zikr) => {
        const current = useAzkar.getState().myWerd;
        const next = current.includes(zikr.id)
          ? current.filter((id) => id !== zikr.id)
          : [...current, zikr.id];
        setMyWerd(next).catch(fail);
      },
      copy: (zikr: Zikr) => {
        Clipboard.setStringAsync(shareText(zikr, language))
          .then(() => showMessage(t('azkar.copied')))
          .catch(fail);
      },
      share: (zikr: Zikr) => {
        // The share sheet hands the text to an app the user picks; Werd sends nothing itself.
        Share.share({ message: shareText(zikr, language) }).catch(fail);
      },
    }),
    [count, toggleFavorite, setMyWerd, listId, language, t, fail],
  );
}
