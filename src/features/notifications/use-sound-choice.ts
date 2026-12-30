import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { showMessage } from '@/components/show-message';
import { useSettings } from '@/state/settings-store';
import type { PrayerName } from '@/state/settings-types';

import { WerdSounds, type PickResult } from '../../../modules/werd-sounds';

import { changesSaved } from './change-preferences';
import type { Translate } from './domain/content';
import { DEFAULT_SOUND, ownFile, type AlertSound } from './domain/sounds';
import { canPlay } from './platform';
import { deleteFile } from './sound-files';
import { afterSyncs } from './sync';
import { useNotificationPreferences } from './use-notification-preferences';

/**
 * Whether a picked file is being copied. Not in the screen: a copy goes on
 * when the screen is left, and another choice made meanwhile would be lost to it.
 */
const useCopying = create<{ copying: boolean }>(() => ({ copying: false }));

/** Counts the pickers opened. Only the answer of the last one counts. */
let lastPicker = 0;
/** Until it answers, or the user is back in Werd without an answer. */
let pickerOpen = false;
/** Counts what the user decided. A picked sound that is still being checked or copied gives way to a later one. */
let lastDecision = 0;

/**
 * What the user picked; null for nothing, or if another picker was opened
 * since. Android may end Werd's activity behind the picker while Werd itself
 * goes on, and the answer then never comes. So nothing waits for it: back in
 * Werd, a picker can be opened again.
 */
async function answerOf<T>(open: () => Promise<T>): Promise<T | null> {
  const own = ++lastPicker;
  pickerOpen = true;
  const back = AppState.addEventListener('change', (state) => {
    if (state === 'active' && own === lastPicker) pickerOpen = false;
  });
  try {
    const answer = await open();
    return own === lastPicker ? answer : null;
  } catch (error) {
    if (own === lastPicker) throw error;
    return null;
  } finally {
    back.remove();
    if (own === lastPicker) pickerOpen = false;
  }
}

/** Gives up a copy that takes too long. What it still brings is deleted. */
function cancelCopy(): void {
  lastDecision++;
  useCopying.setState({ copying: false });
}

/** Changes the sound of all prayers, or of one. */
export function useSoundChoice(prayer: PrayerName | null) {
  const { t } = useTranslation();
  // Keys are built at run time, so the typed i18next function is widened here.
  const translate = t as unknown as Translate;
  const { update } = useNotificationPreferences();
  const { copying } = useCopying();

  /** Saves the choice; null makes the prayer follow the sound of all prayers. */
  const save = (next: AlertSound | null) =>
    update((p) => {
      if (!prayer) return { ...p, prayerSound: next ?? DEFAULT_SOUND };
      const { sound: _, ...rest } = p.prayers[prayer];
      return {
        ...p,
        prayers: { ...p.prayers, [prayer]: next ? { ...rest, sound: next } : rest },
      };
    });

  /** The user's choice of a row that needs no picker. */
  const choose = (next: AlertSound | null) => {
    lastDecision++;
    return save(next);
  };

  /** Opens a picker, and handles what was picked. `current` tells whether the user still wants it. */
  const pick = async <T>(
    open: () => Promise<T | null>,
    handle: (picked: T, current: () => boolean) => Promise<void>,
  ) => {
    if (pickerOpen || useCopying.getState().copying) return;
    let current = () => true;
    try {
      const picked = await answerOf(open);
      if (picked === null) return;
      const own = ++lastDecision;
      current = () => own === lastDecision;
      await handle(picked, current);
    } catch (error) {
      console.warn('A sound could not be chosen', error);
      if (current()) showMessage(t('notifications.sounds.failed'));
    }
  };

  /** Lets the user pick from the phone's list of sounds, which opens on the `marked` one. */
  const pickFromList = (title: string, marked: string | null) =>
    pick(
      async () => {
        const picked = await WerdSounds?.pickPhoneSound(title, marked);
        // Closing the list decides nothing.
        return !picked || picked.kind === 'cancelled' ? null : picked;
      },
      async (picked, current) => {
        if (!('uri' in picked)) {
          if (picked.kind === 'default') await save(DEFAULT_SOUND);
          return;
        }
        const next: AlertSound = { kind: 'phone', uri: picked.uri, name: picked.name ?? '' };
        // Werd's copy of a chosen file is in the phone's list too. Taken as a sound
        // of the phone, it would be deleted as a file that nothing uses.
        await changesSaved();
        if (!current()) return;
        const own = ownFile(next, useSettings.getState().notifications);
        if (own) {
          await save(own);
          return;
        }
        // Checked and saved in one, as a sync in between could delete an unused file: this one.
        const usable = await afterSyncs(async () => {
          const plays = await canPlay(translate, next);
          if (plays && current()) await save(next);
          return plays;
        });
        if (!usable && current()) showMessage(t('notifications.sounds.refused'));
      },
    );

  /** Lets the user pick an audio file, and copies it. Nothing else can be chosen meanwhile. */
  const pickFile = () =>
    pick(
      async () => (await WerdSounds?.pickSoundFile()) ?? null,
      async (source, current) => {
        if (!WerdSounds) return;
        useCopying.setState({ copying: true });
        let copied: PickResult;
        try {
          copied = await WerdSounds.copySoundFile(source);
        } finally {
          // Not after a cancelled copy: another one can be running by now.
          if (current()) useCopying.setState({ copying: false });
        }
        if ('uri' in copied) {
          if (current()) await save({ kind: 'file', uri: copied.uri, name: copied.name ?? '' });
          else await deleteFile(copied.uri);
        } else if (current() && (copied.kind === 'notAudio' || copied.kind === 'tooLarge')) {
          showMessage(t(`notifications.sounds.${copied.kind}`));
        }
      },
    );

  return { choose, pickFromList, pickFile, copying, cancelCopy };
}
