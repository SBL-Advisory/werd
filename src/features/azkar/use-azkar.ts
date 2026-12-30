import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Share } from 'react-native';

import { showMessage } from '@/components/show-message';
import { dateKey } from '@/features/prayer/domain/zoned-date';
import { useSettings } from '@/state/settings-store';

import { askToRemove } from './ask-to-remove';
import { useAzkar } from './azkar-store';
import { azkarBundle } from './content';
import { FAVORITES, listItems, listProgress, MY_WERD } from './domain/lists';
import { roundAt, roundId, type Round } from './domain/rounds';
import type { Zikr } from './domain/schema';
import { shareText, targetCount } from './domain/text';
import { useAzkarClock } from './use-rounds';

/**
 * Reads what is saved, and tries again each minute if that fails. Clears old
 * counts at the start and with each new day.
 */
export function useAzkarDay(now: Date) {
  const clock = useAzkarClock(now);
  const loaded = useAzkar((s) => s.loaded);
  const load = useAzkar((s) => s.load);
  const prune = useAzkar((s) => s.prune);
  useEffect(() => {
    if (loaded) return;
    load(now, clock, azkarBundle()).catch((error: unknown) =>
      console.warn('Azkar progress could not be loaded', error),
    );
  }, [loaded, load, now, clock]);

  const { today } = clock;
  const day = dateKey(today);
  useEffect(() => {
    if (!loaded) return;
    prune(today).catch((error: unknown) =>
      console.warn('Old azkar progress could not be cleared', error),
    );
    // With the day, not with each new object for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, prune, day]);
}

/** The azkar of the round's list with its counts. */
export function useAzkarList(round: Round) {
  const { listId } = round;
  const myWerd = useAzkar((s) => s.myWerd);
  const favorites = useAzkar((s) => s.favorites);
  const progress = useAzkar((s) => s.progress[roundId(round)]);
  const items = useMemo(
    () => listItems(azkarBundle(), listId, { myWerd, favorites }),
    [listId, myWerd, favorites],
  );
  const counts = useMemo(() => progress ?? {}, [progress]);
  return { items, counts, ...listProgress(items, counts) };
}

/**
 * Progress of the present round of several lists, for the overview screens.
 * Renders again when a zikr is finished, not at every repetition.
 */
export function useListsProgress(listIds: readonly string[], now: Date) {
  const clock = useAzkarClock(now);
  const myWerd = useAzkar((s) => s.myWerd);
  const favorites = useAzkar((s) => s.favorites);
  const lists = useMemo(
    () => listIds.map((id) => ({ id, items: listItems(azkarBundle(), id, { myWerd, favorites }) })),
    [listIds, myWerd, favorites],
  );
  const rounds = listIds.map((id) => roundId(roundAt(id, now, clock)));
  // As text, so that equal numbers are the same value.
  const numbers = useAzkar((s) =>
    JSON.stringify(
      Object.fromEntries(
        lists.map(({ id, items }, i) => [id, listProgress(items, s.progress[rounds[i]!] ?? {})]),
      ),
    ),
  );
  return useMemo(
    () => JSON.parse(numbers) as Record<string, { done: number; total: number }>,
    [numbers],
  );
}

/** The card actions. Failures are shown, never swallowed. */
export function useZikrActions(round: Round) {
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
      count: (zikr: Zikr) => count(round, zikr.id, targetCount(zikr)),
      favorite: (zikr: Zikr) => {
        const isFavorite = () => useAzkar.getState().favorites.includes(zikr.id);
        if (round.listId === FAVORITES && isFavorite()) {
          askToRemove(t('azkar.unfavorite'), t('azkar.unfavoriteConfirm'), () => {
            if (isFavorite()) toggleFavorite(zikr.id).catch(fail);
          });
        } else {
          toggleFavorite(zikr.id).catch(fail);
        }
      },
      werd: (zikr: Zikr) => {
        const { myWerd } = useAzkar.getState();
        const remove = () => {
          const others = useAzkar.getState().myWerd.filter((id) => id !== zikr.id);
          setMyWerd(others).catch(fail);
        };
        if (!myWerd.includes(zikr.id)) setMyWerd([...myWerd, zikr.id]).catch(fail);
        else if (round.listId !== MY_WERD) remove();
        else askToRemove(t('azkar.removeFromWerd'), t('azkar.removeWerdConfirm'), remove);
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
    [count, toggleFavorite, setMyWerd, round, language, t, fail],
  );
}
