import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';
import { readyI18n } from '@/i18n';
import type { CalculationSettings, Language, UserLocation } from '@/state/settings-types';
import type { AppColor } from '@/theme/app-color';

import { WerdWidgets } from '../../../modules/werd-widgets';

import { notificationColor, requestFor, type Translate } from './domain/content';
import { justDue, planNotifications } from './domain/plan';
import type { NotificationPreferences } from './domain/preferences';
import { reconcile, type NotificationScheduler, type ReconcileResult } from './domain/reconcile';
import { playedSound, soundsIn } from './domain/sounds';
import {
  dismissOldAlerts,
  ensureChannels,
  ensureSounds,
  exactTimingAllowed,
  expoScheduler,
  MAX_SCHEDULED,
  notificationPermission,
  removeUnusedSounds,
} from './platform';
import { deleteDroppedFiles } from './sound-files';

export type SyncInput = {
  location: UserLocation | null;
  calculation: CalculationSettings;
  preferences: NotificationPreferences;
  language: Language;
  /** Whether times are written on the 24-hour clock. */
  hour24: boolean;
  color: AppColor;
  now?: Date;
};

let queue: Promise<unknown> = Promise.resolve();

type Sync = {
  input: SyncInput;
  scheduler: NotificationScheduler;
  started: boolean;
  /** Finishes once the phone has these settings, or newer ones. */
  run: Promise<ReconcileResult>;
  /** The sync right after this one, with newer settings. */
  next: Sync | null;
};

/** The sync asked for last, unless an action was asked for after it. */
let last: Sync | null = null;

/**
 * Whether this process has set every alarm again. The first sync in each
 * process does, since a force-stop (which some phones do when the app is
 * swiped away) drops the alarms while the scheduler's record keeps them.
 * It costs no storage: Android writes the record's file only when it changes.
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
 * at once, and each must see the result of the one before. Only the last of
 * several quick changes counts: a sync that is still waiting takes the newest
 * settings, and one that is running stops and leaves the rest to it.
 */
export function syncNotifications(
  input: SyncInput,
  scheduler: NotificationScheduler = expoScheduler,
): Promise<ReconcileResult> {
  const previous = last?.scheduler === scheduler ? last : null;
  if (previous && !previous.started) {
    previous.input = input;
    return previous.run;
  }
  const own = queue.then(() => {
    sync.started = true;
    return runSync(sync.input, scheduler, () => sync.next !== null);
  });
  queue = own.catch(() => undefined).then(() => listeners.forEach((listener) => listener()));
  const sync: Sync = {
    input,
    scheduler,
    started: false,
    run: own.then((result) => (result.stopped && sync.next ? sync.next.run : result)),
    next: null,
  };
  if (previous) previous.next = sync;
  last = sync;
  return sync.run;
}

/**
 * Runs an action once the syncs already asked for are done, and holds back
 * later ones meanwhile. A sync deletes the channels its settings do not use,
 * which could be the one a sound was just chosen for.
 */
export function afterSyncs<T>(action: () => Promise<T>): Promise<T> {
  // Later syncs must not join one that runs before the action, nor stop it.
  last = null;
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
  { location, calculation, preferences, language, hour24, color, now = new Date() }: SyncInput,
  scheduler: NotificationScheduler,
  stop: () => boolean,
): Promise<ReconcileResult> {
  const startedAt = Date.now();
  const allowed = (await notificationPermission()) === 'granted';
  const exact = await exactTimingAllowed();
  if (!allowed || !location || !preferences.enabled) {
    const cleared = await reconcile(scheduler, [], { exact, stop });
    if (!cleared.stopped) {
      tellWidgets([]);
      await deleteDroppedFiles(preferences);
    }
    return cleared;
  }
  // Keys are built at run time, so the typed i18next function is widened here.
  const t = (await readyI18n(language)).getFixedT(language) as unknown as Translate;
  await ensureChannels(t);
  const playable = await ensureSounds(t, soundsIn(preferences));
  const plan = { provider: adhanProvider, location, calculation, preferences, now };
  const planned = planNotifications({ ...plan, limit: MAX_SCHEDULED });
  const result = await reconcile(
    scheduler,
    planned.map((n) => ({
      ...requestFor(
        n,
        t,
        language,
        location.timeZone,
        hour24,
        // A sound that is gone, or that the phone refuses, gives way to the default.
        n.kind === 'prayer' ? playable(playedSound(preferences, n.prayer)) : undefined,
      ),
      color: notificationColor(color),
    })),
    {
      exact,
      force: !rearmed,
      due: justDue(plan),
      clock: () => now.getTime() + Date.now() - startedAt,
      limit: MAX_SCHEDULED,
      stop,
    },
  );
  // The sync that made this one stop does all of the rest.
  if (result.stopped) return result;
  rearmed = true;
  tellWidgets(planned.map((n) => n.fireAt.getTime()));
  // Only once no alert uses them, and a late one may. At worst an unused channel
  // stays in the system's list, and a file until the next sync.
  if (result.late.length === 0) {
    await removeUnusedSounds(soundsIn(preferences)).catch((error: unknown) =>
      console.warn('Unused sounds could not be removed', error),
    );
    await deleteDroppedFiles(preferences);
  }
  await dismissOldAlerts(now).catch((error: unknown) =>
    console.warn('Old alerts could not be cleared', error),
  );
  return result;
}
