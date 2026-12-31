import { showMessage } from '@/components/show-message';
import { i18n } from '@/i18n';

let queue: Promise<unknown> = Promise.resolve();

/**
 * Runs saves one after another, so none is lost while another is being saved. An action that changes
 * part of a value reads the rest from the store when it runs, not from a render, which may be older.
 */
export function inTurn<T>(action: () => Promise<T>): Promise<T> {
  const run = queue.then(action);
  queue = run.catch(() => undefined);
  return run;
}

/** `inTurn`, with a message when the save fails. Resolves to whether it was saved; never rejects. */
export async function saveInTurn(action: () => Promise<unknown>): Promise<boolean> {
  try {
    await inTurn(action);
    return true;
  } catch (error) {
    console.error('A change could not be saved', error);
    showMessage(i18n.t('common.saveFailed'));
    return false;
  }
}
