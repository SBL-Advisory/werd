import { useSettings } from '@/state/settings-store';

import type { NotificationPreferences } from './domain/preferences';
import { droppedFiles } from './domain/sounds';
import { deleteFile, dropFiles } from './sound-files';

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

/** Resolves once the changes asked for so far are saved, or have failed. */
export async function changesSaved(): Promise<void> {
  await queue;
}

async function save(change: PreferencesChange): Promise<boolean> {
  const before = useSettings.getState().notifications;
  const after = change(before);
  try {
    await useSettings.getState().setSetting('notifications', after);
  } catch (error) {
    console.error('Notification preferences could not be saved', error);
    // A sound file copied for this choice has no use now, and no alert has it.
    for (const uri of droppedFiles(after, before)) await deleteFile(uri);
    return false;
  }
  dropFiles(droppedFiles(before, after));
  return true;
}
