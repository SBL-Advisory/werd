/**
 * @jest-environment node
 */
import { DEFAULT_NOTIFICATIONS } from '@/features/notifications/domain/preferences';
import type { PermissionState } from '@/features/notifications/platform';
import type { SyncInput } from '@/features/notifications/sync';
import { ar } from '@/i18n/ar';
import type { UserLocation } from '@/state/settings-types';

import { FakeScheduler } from '../helpers/fake-scheduler';

const mockPlatform = {
  permission: 'granted' as PermissionState,
  exact: true,
};

jest.mock('@/features/notifications/platform', () => ({
  ensureChannels: jest.fn(async () => undefined),
  exactTimingAllowed: jest.fn(async () => mockPlatform.exact),
  notificationPermission: jest.fn(async () => mockPlatform.permission),
  expoScheduler: null,
}));

type SyncModule = typeof import('@/features/notifications/sync');

/** A fresh copy of the module, as in a new app process. */
function freshSync(): SyncModule {
  let module: SyncModule | undefined;
  jest.isolateModules(() => {
    module = jest.requireActual<SyncModule>('@/features/notifications/sync');
  });
  if (!module) throw new Error('sync module not loaded');
  return module;
}

const MECCA: UserLocation = {
  latitude: 21.4225,
  longitude: 39.8262,
  timeZone: 'Asia/Riyadh',
  cityId: null,
  countryCode: 'SA',
  displayName: 'Mecca, Saudi Arabia',
  displayNameAr: null,
  source: 'manual',
};

function input(overrides: Partial<SyncInput> = {}): SyncInput {
  return {
    location: MECCA,
    calculation: {
      methodId: 'UmmAlQura',
      asrMethod: 'standard',
      highLatitudeRule: 'recommended',
      adjustmentsMinutes: {},
    },
    preferences: { ...DEFAULT_NOTIFICATIONS, enabled: true },
    language: 'ar',
    color: 'cobalt',
    now: new Date('2026-03-10T10:00:00Z'),
    ...overrides,
  };
}

beforeEach(() => {
  mockPlatform.permission = 'granted';
  mockPlatform.exact = true;
});

describe('syncNotifications', () => {
  it('schedules a week of alerts with text in the chosen language', async () => {
    const { syncNotifications } = freshSync();
    const scheduler = new FakeScheduler();
    const result = await syncNotifications(input(), scheduler);
    expect(result.scheduled.length).toBeGreaterThanOrEqual(6 * 5);
    const fajr = [...scheduler.requests.values()].find((r) => r.id.startsWith('prayer:fajr:'));
    expect(fajr?.title).toBe(ar.prayers.fajr);
    expect(fajr?.channelId).toBe('prayers');
  });

  it.each([
    ['permission is missing', { permission: 'askable' as const }, {}],
    ['there is no location', {}, { location: null }],
    ['notifications are off', {}, { preferences: DEFAULT_NOTIFICATIONS }],
  ])('cancels its own notifications when %s', async (_, state, overrides) => {
    const { syncNotifications } = freshSync();
    const scheduler = new FakeScheduler();
    await syncNotifications(input(), scheduler);
    scheduler.store.set('test', null);
    Object.assign(mockPlatform, state);
    await syncNotifications(input(overrides), scheduler);
    expect([...scheduler.store.keys()]).toEqual(['test']);
  });

  it('schedules again in the new colour when the colour changes', async () => {
    const { syncNotifications } = freshSync();
    const scheduler = new FakeScheduler();
    const first = await syncNotifications(input(), scheduler);
    const changed = await syncNotifications(input({ color: 'maroon' }), scheduler);
    expect(changed.scheduled).toEqual(first.scheduled);
    expect(new Set([...scheduler.requests.values()].map((r) => r.color))).toEqual(
      new Set(['#7A1F33']),
    );
  });

  it('sets every alarm again on the first sync of a process, then only changes', async () => {
    const scheduler = new FakeScheduler();
    const first = await freshSync().syncNotifications(input(), scheduler);

    // A new process: the record still lists every alarm, but a force-stop may have dropped them.
    const sync = freshSync();
    const again = await sync.syncNotifications(input(), scheduler);
    expect(again.scheduled).toEqual(first.scheduled);
    expect(again.kept).toEqual([]);

    const later = await sync.syncNotifications(input(), scheduler);
    expect(later.scheduled).toEqual([]);
    expect(later.kept).toEqual(first.scheduled);
  });

  it('sets the alarms again when exact timing is granted', async () => {
    const { syncNotifications } = freshSync();
    const scheduler = new FakeScheduler();
    mockPlatform.exact = false;
    const first = await syncNotifications(input(), scheduler);
    mockPlatform.exact = true;
    expect((await syncNotifications(input(), scheduler)).scheduled).toEqual(first.scheduled);
  });

  it('runs one sync at a time and carries on after a failure', async () => {
    const { syncNotifications, onSynced } = freshSync();
    const scheduler = new FakeScheduler();
    const order: string[] = [];
    const scheduled = scheduler.scheduled.bind(scheduler);
    let calls = 0;
    scheduler.scheduled = async () => {
      calls += 1;
      if (calls === 1) throw new Error('storage unavailable');
      return scheduled();
    };
    const finished = jest.fn();
    onSynced(finished);

    const failing = syncNotifications(input(), scheduler).then(
      () => order.push('first ok'),
      () => order.push('first failed'),
    );
    const next = syncNotifications(input(), scheduler).then((r) =>
      order.push(`second scheduled ${r.scheduled.length > 0}`),
    );
    await Promise.all([failing, next]);
    expect(order).toEqual(['first failed', 'second scheduled true']);
    expect(finished).toHaveBeenCalledTimes(2);
  });
});
