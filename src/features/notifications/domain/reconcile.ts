import { isPlannedId } from './plan';

/** What a notification shows and when; the signature tells whether a scheduled one is still current. */
export type NotificationRequest = {
  id: string;
  fireAt: Date;
  title: string;
  body: string;
  channelId: string;
  /** The tint of the small icon, #RRGGBB. Android only. */
  color: string;
};

export type ScheduledNotification = { id: string; signature: string | null };

/** The platform's notification scheduling. Policy stays out of it. */
export interface NotificationScheduler {
  scheduled(): Promise<ScheduledNotification[]>;
  /** Schedules the request, replacing any scheduled under the same ID. */
  schedule(request: NotificationRequest, signature: string): Promise<void>;
  cancel(id: string): Promise<void>;
  /** Cancels every scheduled notification in one step. */
  cancelAll(): Promise<void>;
}

/**
 * What makes a scheduled notification current. Exact timing is part of it
 * because Android picks exact or inexact delivery when the alarm is set, so
 * granting exact timing later must set the alarms again. The time comes first:
 * `scheduledTime` reads it back.
 */
export function signatureOf(request: NotificationRequest, exact: boolean): string {
  return [
    request.fireAt.getTime(),
    request.channelId,
    request.title,
    request.body,
    request.color,
    exact ? 'exact' : 'inexact',
  ].join('|');
}

/** When a scheduled notification was to come, in milliseconds. NaN without a signature. */
function scheduledTime(signature: string | null): number {
  return signature ? Number(signature.split('|', 1)[0]) : NaN;
}

/**
 * How far the time of a late notification may be from the plan and still stand. Setting the same
 * place again some streets away moves a prayer by a minute.
 */
const SAME_TIME_MS = 2 * 60_000;

export type ReconcileResult = {
  scheduled: string[];
  cancelled: string[];
  kept: string[];
  /** Past their time and left for the phone to deliver. */
  late: string[];
  /** Whether it stopped before the end, as `stop` asked. */
  stopped: boolean;
};

export type ReconcileOptions = {
  /** Whether alarms can fire at the exact minute right now. */
  exact: boolean;
  /**
   * Schedule every wanted notification again even if it looks current. The
   * scheduler's list is its own record, not the system's alarms: Android drops
   * an app's alarms when it is force-stopped, and the record does not notice.
   */
  force?: boolean;
  /**
   * The alerts whose time has just come, with that time in milliseconds. One
   * that is still scheduled for it is about to be delivered, so it is neither
   * cancelled nor scheduled again.
   */
  due?: ReadonlyMap<string, number>;
  /** The time now, as it moves on while the alerts are set. */
  clock?: () => number;
  /** Most notifications the phone keeps scheduled. */
  limit?: number;
  /** Asked before each change; the rest is left to the next call once it says so. */
  stop?: () => boolean;
};

/**
 * Makes the scheduled notifications match the wanted ones: cancels those no
 * longer wanted, schedules new or changed ones, and leaves current ones and
 * late ones alone. Works in order of time, soonest first, so that the coming
 * days are right however early it ends.
 * Notifications this app did not plan, such as a test notification, are left
 * untouched.
 */
export async function reconcile(
  scheduler: NotificationScheduler,
  wanted: NotificationRequest[],
  { exact, force = false, due, clock, limit = Infinity, stop }: ReconcileOptions,
): Promise<ReconcileResult> {
  const all = await scheduler.scheduled();
  const existing = new Map(all.filter((s) => isPlannedId(s.id)).map((s) => [s.id, s.signature]));
  const wantedIds = new Set(wanted.map((w) => w.id));
  const result: ReconcileResult = {
    scheduled: [],
    cancelled: [],
    kept: [],
    late: [],
    stopped: false,
  };

  // In one step, so that none is left to sound if the app is closed right now. One by one, each
  // would be a write to the phone's storage.
  if (wanted.length === 0 && !due?.size && existing.size > 0 && existing.size === all.length) {
    await scheduler.cancelAll();
    result.cancelled.push(...existing.keys());
    return result;
  }

  const unwanted = [...existing]
    .filter(([id]) => !wantedIds.has(id))
    .map(([id, signature]) => ({ id, at: scheduledTime(signature) || 0 }))
    .sort((a, b) => a.at - b.at);
  const cancel = async (id: string) => {
    await scheduler.cancel(id);
    existing.delete(id);
    result.cancelled.push(id);
  };
  /** An alert due at `time` or not at all, which can no longer be set. */
  const settle = async (id: string, time: number | undefined) => {
    // By its own time too: after a change of place or settings, the one still
    // scheduled can be for a time that is no longer right.
    const planned = scheduledTime(existing.get(id) ?? null);
    if (time !== undefined && Math.abs(planned - time) <= SAME_TIME_MS) {
      result.late.push(id);
    } else if (existing.has(id)) {
      await cancel(id);
    }
  };

  const steps = [
    ...unwanted.map(({ id, at }) => ({ at, id, request: null })),
    ...wanted.map((request) => ({ at: request.fireAt.getTime(), id: request.id, request })),
  ].sort((a, b) => a.at - b.at);
  for (const { at, id, request } of steps) {
    if (stop?.()) {
      result.stopped = true;
      break;
    }
    if (!request) {
      if (existing.has(id)) await settle(id, due?.get(id));
      continue;
    }
    // Its time can come while the ones before it are set. The library takes an
    // alert that is set for a time in the past off its list, undelivered.
    if (clock && at <= clock()) {
      await settle(id, at);
      continue;
    }
    const signature = signatureOf(request, exact);
    if (!force && existing.get(id) === signature) {
      result.kept.push(id);
      continue;
    }
    // Room for a new one is made at the far end, never among the coming days.
    if (!existing.has(id) && existing.size >= limit) {
      const last = unwanted.findLast((u) => existing.has(u.id));
      if (last) await cancel(last.id);
    }
    await scheduler.schedule(request, signature);
    existing.set(id, signature);
    result.scheduled.push(id);
  }
  return result;
}
