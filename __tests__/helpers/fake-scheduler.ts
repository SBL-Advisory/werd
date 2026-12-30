import type {
  NotificationRequest,
  NotificationScheduler,
} from '@/features/notifications/domain/reconcile';

/** Keeps scheduled notifications in memory and records every call. */
export class FakeScheduler implements NotificationScheduler {
  store = new Map<string, string | null>();
  requests = new Map<string, NotificationRequest>();
  calls: string[] = [];

  async scheduled() {
    return [...this.store].map(([id, signature]) => ({ id, signature }));
  }

  async schedule(request: NotificationRequest, signature: string) {
    this.calls.push(`schedule ${request.id}`);
    this.store.set(request.id, signature);
    this.requests.set(request.id, request);
  }

  async cancel(id: string) {
    this.calls.push(`cancel ${id}`);
    this.store.delete(id);
    this.requests.delete(id);
  }

  async cancelAll() {
    this.calls.push('cancel all');
    this.store.clear();
    this.requests.clear();
  }
}

/**
 * Keeps the system's alarms apart from the scheduler's own record, as Android
 * and expo-notifications do: only an alarm delivers an alert, and only the
 * record is what `scheduled` answers with.
 */
export class FakePhone extends FakeScheduler {
  alarms = new Map<string, number>();
  /** IDs, in the order they were delivered. */
  delivered: string[] = [];

  override async schedule(request: NotificationRequest, signature: string) {
    await super.schedule(request, signature);
    this.alarms.set(request.id, request.fireAt.getTime());
  }

  override async cancel(id: string) {
    await super.cancel(id);
    this.alarms.delete(id);
  }

  override async cancelAll() {
    await super.cancelAll();
    this.alarms.clear();
  }

  /** The system drops the alarms, and the record does not notice. */
  forceStop() {
    this.alarms.clear();
  }

  /** Time goes on: alarms up to then deliver their alert, which leaves the record. */
  passUntil(time: number) {
    for (const [id, at] of [...this.alarms].sort(([, a], [, b]) => a - b)) {
      if (at > time) break;
      this.delivered.push(id);
      this.alarms.delete(id);
      this.store.delete(id);
      this.requests.delete(id);
    }
  }
}
