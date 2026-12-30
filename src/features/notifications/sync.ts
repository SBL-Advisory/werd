import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';
import { readyI18n } from '@/i18n';
import type { CalculationSettings, Language, UserLocation } from '@/state/settings-types';
import type { AppColor } from '@/theme/app-color';

import { WerdWidgets } from '../../../modules/werd-widgets';

import { notificationColor, requestFor, type Translate } from './domain/content';
import { planNotifications } from './domain/plan';
import type { NotificationPreferences } from './domain/preferences';
import { reconcile, type NotificationScheduler, type ReconcileResult } from './domain/reconcile';
import { playedSound, soundsIn } from './domain/sounds';
import {
  ensureChannels,
  ensureSounds,
  exactTimingAllowed,
  expoScheduler,
  notificationPermission,
  removeUnusedSounds,
} from './platform';

export type SyncInput = {
  location: UserLocation | null;
  calculation: CalculationSettings;
  preferences: NotificationPreferences;
  language: Language;
  color: AppColor;
  now?: Date;
};

let queue: Promise<unknown> = Promise.resolve();

/**
 * Whether this process has set every alarm again. The first sync in each
 * process does, since a force-stop (which some phones do when the app is
 * swiped away) drops the alarms while the scheduler's record keeps them.
 */
let rearmed = false;

const listeners = new Set<() => void>();

/** Calls back after every sync, finished or failed. Returns the unsubscribe. */
export function onSynced(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Brings the scheduled notifications in line with the settings. Runs one at a
 * time: a launch, a return to the foreground and a settings change can all ask
 * at once, and each must see the result of the one before.
 */
export function syncNotifications(
  input: SyncInput,
  scheduler: NotificationScheduler = expoScheduler,
): Promise<ReconcileResult> {
  const run = queue.then(() => runSync(input, scheduler));
  queue = run.catch(() => undefined).then(() => listeners.forEach((listener) => listener()));
  return run;
}

/**
 * Runs an action once the syncs already asked for are done, and holds back
 * later ones meanwhile. A sync deletes the channels its settings do not use,
 * which could be the one a sound was just chosen for.
 */
export function afterSyncs<T>(action: () => Promise<T>): Promise<T> {
  const run = queue.then(action);
  queue = run.catch(() => undefined);
  return run;
}

/** Tells the widgets when the alerts come. The alerts themselves are planned by then, whatever happens here. */
function tellWidgets(times: number[]) {
  try {
    WerdWidgets?.setAlerts(times);
  } catch (error: unknown) {
    console.warn('The widgets could not be told when the alerts come', error);
  }
}

async function runSync(
  { location, calculation, preferences, language, color, now = new Date() }: SyncInput,
  scheduler: NotificationScheduler,
): Promise<ReconcileResult> {
  const allowed = (await notificationPermission()) === 'granted';
  const options = { exact: await exactTimingAllowed(), force: !rearmed };
  if (!allowed || !location || !preferences.enabled) {
    const cleared = await reconcile(scheduler, [], options);
    tellWidgets([]);
    return cleared;
  }
  // Keys are built at run time, so the typed i18next function is widened here.
  const t = (await readyI18n(language)).getFixedT(language) as unknown as Translate;
  await ensureChannels(t);
  const playable = await ensureSounds(t, soundsIn(preferences));
  const planned = planNotifications({
    provider: adhanProvider,
    location,
    calculation,
    preferences,
    now,
  });
  const result = await reconcile(
    scheduler,
    planned.map((n) => ({
      ...requestFor(
        n,
        t,
        language,
        location.timeZone,
        // A sound that is gone, or that the phone refuses, gives way to the default.
        n.kind === 'prayer' ? playable(playedSound(preferences, n.prayer)) : undefined,
      ),
      color: notificationColor(color),
    })),
    options,
  );
  rearmed = true;
  tellWidgets(planned.map((n) => n.fireAt.getTime()));
  // Only now that no alert uses them. At worst an unused channel stays in the system's list.
  await removeUnusedSounds(soundsIn(preferences)).catch((error: unknown) =>
    console.warn('Unused sounds could not be removed', error),
  );
  return result;
}
