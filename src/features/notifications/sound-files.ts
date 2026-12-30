import { useSettings } from '@/state/settings-store';

import { WerdSounds } from '../../../modules/werd-sounds';

import type { NotificationPreferences } from './domain/preferences';
import { usesFile } from './domain/sounds';

/**
 * Copies of the user's own files that no setting has any more, while alerts
 * may still be scheduled with them. Kept in memory alone: if the app ends
 * first, a file stays behind, which is better than an alert without its sound.
 */
const unused = new Set<string>();

/** Has files deleted once the alerts have moved on from them. */
export function dropFiles(uris: string[]): void {
  uris.forEach((uri) => unused.add(uri));
}

/** Deletes the dropped files, after a sync that left no alert with a sound not in `scheduled`. */
export async function deleteDroppedFiles(scheduled: NotificationPreferences): Promise<void> {
  for (const uri of [...unused]) {
    // Asked for each file anew, as it can be chosen again meanwhile.
    const inUse = [scheduled, useSettings.getState().notifications].some((preferences) =>
      usesFile(preferences, uri),
    );
    if (inUse) continue;
    unused.delete(uri);
    await deleteFile(uri);
  }
}

/** Deletes a copied file. A failure leaves it behind, nothing worse. */
export async function deleteFile(uri: string): Promise<void> {
  try {
    await WerdSounds?.deleteSoundFile(uri);
  } catch (error) {
    console.warn('A sound file could not be deleted', error);
  }
}
