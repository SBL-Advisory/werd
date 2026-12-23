import { useSettings } from '@/state/settings-store';

import { WerdSounds } from '../../../modules/werd-sounds';

import type { NotificationPreferences } from './domain/preferences';
import { droppedFiles } from './domain/sounds';

export type PreferencesChange = (current: NotificationPreferences) => NotificationPreferences;

let queue: Promise<unknown> = Promise.resolve();

/**
 * Saves a change to the notification preferences. Changes are saved one after
 * another, each applied to the latest saved preferences, so quick taps on a
 * stepper all count. Resolves to whether it was saved.
 */
export function changePreferences(change: PreferencesChange): Promise<boolean> {
  const run = queue.then(() => save(change));
  queue = run.catch(() => undefined);
  return run;
}

async function save(change: PreferencesChange): Promise<boolean> {
  const before = useSettings.getState().notifications;
  const after = change(before);
  try {
    await useSettings.getState().setSetting('notifications', after);
  } catch (error) {
    console.error('Notification preferences could not be saved', error);
    // A sound file copied for this choice has no use now.
    await deleteFiles(droppedFiles(after, before));
    return false;
  }
  await deleteFiles(droppedFiles(before, after));
  return true;
}

/** Deletes copied sound files. A failure leaves a file behind, nothing worse. */
async function deleteFiles(uris: string[]): Promise<void> {
  for (const uri of uris) {
    try {
      await WerdSounds?.deleteSoundFile(uri);
    } catch (error) {
      console.warn('A sound file could not be deleted', error);
    }
  }
}
