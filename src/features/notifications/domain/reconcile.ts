import { ID_PREFIXES } from './plan';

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
}

/**
 * What makes a scheduled notification current. Exact timing is part of it
 * because Android picks exact or inexact delivery when the alarm is set, so
 * granting exact timing later must set the alarms again.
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

function isOurs(id: string): boolean {
  return ID_PREFIXES.some((prefix) => id.startsWith(prefix));
}

export type ReconcileResult = { scheduled: string[]; cancelled: string[]; kept: string[] };

export type ReconcileOptions = {
  /** Whether alarms can fire at the exact minute right now. */
  exact: boolean;
  /**
   * Schedule every wanted notification again even if it looks current. The
   * scheduler's list is its own record, not the system's alarms: Android drops
   * an app's alarms when it is force-stopped, and the record does not notice.
   */
  force?: boolean;
};

/**
 * Makes the scheduled notifications match the wanted ones: cancels those no
 * longer wanted, schedules new or changed ones, and leaves current ones alone.
 * Notifications this app did not plan, such as a test notification, are left
 * untouched.
 */
export async function reconcile(
  scheduler: NotificationScheduler,
  wanted: NotificationRequest[],
  { exact, force = false }: ReconcileOptions,
): Promise<ReconcileResult> {
  const existing = new Map(
    (await scheduler.scheduled()).filter((s) => isOurs(s.id)).map((s) => [s.id, s.signature]),
  );
  const wantedIds = new Set(wanted.map((w) => w.id));
  const result: ReconcileResult = { scheduled: [], cancelled: [], kept: [] };

  for (const id of existing.keys()) {
    if (!wantedIds.has(id)) {
      await scheduler.cancel(id);
      result.cancelled.push(id);
    }
  }
  for (const request of wanted) {
    const signature = signatureOf(request, exact);
    if (!force && existing.get(request.id) === signature) {
      result.kept.push(request.id);
      continue;
    }
    await scheduler.schedule(request, signature);
    result.scheduled.push(request.id);
  }
  return result;
}
