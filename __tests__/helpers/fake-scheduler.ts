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
}
