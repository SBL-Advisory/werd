/**
 * @jest-environment node
 */
import { DEFAULT_NOTIFICATIONS } from '@/features/notifications/domain/preferences';
import { channelOf, DEFAULT_SOUND, type AlertSound } from '@/features/notifications/domain/sounds';
import type { PermissionState } from '@/features/notifications/platform';
import type { SyncInput } from '@/features/notifications/sync';
import { ar } from '@/i18n/ar';
import type { UserLocation } from '@/state/settings-types';

import { FakeScheduler } from '../helpers/fake-scheduler';

const mockPlatform = {
  permission: 'granted' as PermissionState,
  exact: true,
  /** Sounds the phone refuses, by channel. */
  refused: new Set<string>(),
  removeUnusedSounds: jest.fn(async (_: AlertSound[]) => undefined),
};

jest.mock('@/features/notifications/platform', () => ({
  ensureChannels: jest.fn(async () => undefined),
  ensureSounds: jest.fn(async () => (sound: AlertSound) => {
    const { channelOf: idOf, DEFAULT_SOUND: fallback } = jest.requireActual<
      typeof import('@/features/notifications/domain/sounds')
    >('@/features/notifications/domain/sounds');
    return mockPlatform.refused.has(idOf(sound)) ? fallback : sound;
  }),
  removeUnusedSounds: (sounds: AlertSound[]) => mockPlatform.removeUnusedSounds(sounds),
  exactTimingAllowed: jest.fn(async () => mockPlatform.exact),
  notificationPermission: jest.fn(async () => mockPlatform.permission),
  expoScheduler: null,
}));

const mockSetAlerts = jest.fn((_: number[]) => undefined);

jest.mock('../../modules/werd-widgets', () => ({
  WerdWidgets: { setAlerts: (times: number[]) => mockSetAlerts(times) },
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
  mockPlatform.refused.clear();
  mockPlatform.removeUnusedSounds.mockReset().mockResolvedValue(undefined);
  mockSetAlerts.mockReset();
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

  it('tells the widgets when its alerts come, and when none are left', async () => {
    const { syncNotifications } = freshSync();
    const scheduler = new FakeScheduler();
    await syncNotifications(input(), scheduler);
    const times = [...scheduler.requests.values()].map((r) => r.fireAt.getTime());
    expect(times.length).toBeGreaterThan(0);
    expect(mockSetAlerts).toHaveBeenLastCalledWith(times);
    // All of them again, not only those that changed.
    await syncNotifications(input(), scheduler);
    expect(mockSetAlerts).toHaveBeenLastCalledWith(times);
    await syncNotifications(input({ preferences: DEFAULT_NOTIFICATIONS }), scheduler);
    expect(mockSetAlerts).toHaveBeenLastCalledWith([]);
  });

  it('still succeeds when the widgets cannot be told', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { syncNotifications } = freshSync();
    const scheduler = new FakeScheduler();
    mockSetAlerts.mockImplementation(() => {
      throw new Error('no widgets');
    });
    const planned = await syncNotifications(input(), scheduler);
    expect(planned.scheduled.length).toBeGreaterThan(0);
    // What follows is still done.
    expect(mockPlatform.removeUnusedSounds).toHaveBeenCalledTimes(1);
    const cleared = await syncNotifications(input({ location: null }), scheduler);
    expect(cleared.cancelled).toHaveLength(planned.scheduled.length);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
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

  describe('with chosen sounds', () => {
    const AZAN: AlertSound = { kind: 'file', uri: 'content://azan', name: 'Azan' };
    const CHIME: AlertSound = { kind: 'phone', uri: 'content://chime', name: 'Chime' };
    const chosen = {
      ...DEFAULT_NOTIFICATIONS,
      enabled: true,
      prayerSound: AZAN,
      prayers: {
        ...DEFAULT_NOTIFICATIONS.prayers,
        fajr: { enabled: true, offsetMinutes: 0, sound: CHIME },
        isha: { enabled: true, offsetMinutes: 10 },
      },
    };
    const channels = (scheduler: FakeScheduler, prayer: string) => [
      ...new Set(
        [...scheduler.requests.values()]
          .filter((r) => r.id.startsWith(`prayer:${prayer}:`))
          .map((r) => r.channelId),
      ),
    ];

    it('schedules each prayer on the channel of its sound', async () => {
      const { syncNotifications } = freshSync();
      const scheduler = new FakeScheduler();
      await syncNotifications(input(), scheduler);
      // Only the alerts whose sound changed are set again.
      const changed = await syncNotifications(input({ preferences: chosen }), scheduler);
      expect(channels(scheduler, 'fajr')).toEqual([channelOf(CHIME)]);
      expect(channels(scheduler, 'dhuhr')).toEqual([channelOf(AZAN)]);
      // Moved, so not the user's own file.
      expect(channels(scheduler, 'isha')).toEqual([channelOf(DEFAULT_SOUND)]);
      expect(changed.scheduled.length).toBeGreaterThan(0);
      expect(
        (await syncNotifications(input({ preferences: chosen }), scheduler)).scheduled,
      ).toEqual([]);
    });

    it("plays the phone's default for a sound the phone refuses", async () => {
      const { syncNotifications } = freshSync();
      const scheduler = new FakeScheduler();
      mockPlatform.refused.add(channelOf(AZAN));
      await syncNotifications(input({ preferences: chosen }), scheduler);
      expect(channels(scheduler, 'dhuhr')).toEqual([channelOf(DEFAULT_SOUND)]);
      expect(channels(scheduler, 'fajr')).toEqual([channelOf(CHIME)]);
    });

    it('removes unused channels only after the alerts have left them', async () => {
      const { syncNotifications } = freshSync();
      const scheduler = new FakeScheduler();
      await syncNotifications(input({ preferences: chosen }), scheduler);
      const inUse: string[][] = [];
      mockPlatform.removeUnusedSounds.mockImplementation(async () => {
        inUse.push([...new Set([...scheduler.requests.values()].map((r) => r.channelId))]);
      });
      await syncNotifications(input(), scheduler);
      expect(inUse).toEqual([[channelOf(DEFAULT_SOUND)]]);
      expect(mockPlatform.removeUnusedSounds).toHaveBeenLastCalledWith([]);
    });

    it('still succeeds when unused channels cannot be removed', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      const { syncNotifications } = freshSync();
      mockPlatform.removeUnusedSounds.mockRejectedValue(new Error('no channels'));
      const result = await syncNotifications(input(), new FakeScheduler());
      expect(result.scheduled.length).toBeGreaterThan(0);
      warn.mockRestore();
    });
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

  it('runs an action between syncs, after those already asked for', async () => {
    const { syncNotifications, afterSyncs } = freshSync();
    const order: string[] = [];
    const sync = (name: string) =>
      syncNotifications(input(), new FakeScheduler()).then(() => order.push(name));
    const first = sync('first sync');
    const action = afterSyncs(async () => {
      order.push('action starts');
      await new Promise((resolve) => setTimeout(resolve, 5));
      order.push('action ends');
    });
    const failing = afterSyncs(() => Promise.reject(new Error('no'))).catch(() => undefined);
    await Promise.all([first, action, failing, sync('second sync')]);
    expect(order).toEqual(['first sync', 'action starts', 'action ends', 'second sync']);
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
