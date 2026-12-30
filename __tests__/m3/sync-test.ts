/**
 * @jest-environment node
 */
import { DEFAULT_NOTIFICATIONS } from '@/features/notifications/domain/preferences';
import { channelOf, DEFAULT_SOUND, type AlertSound } from '@/features/notifications/domain/sounds';
import type { PermissionState } from '@/features/notifications/domain/alert-state';
import type { SyncInput } from '@/features/notifications/sync';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';
import { durationWords } from '@/i18n/numbers';
import type { UserLocation } from '@/state/settings-types';

import { FakePhone, FakeScheduler } from '../helpers/fake-scheduler';

const mockPlatform = {
  permission: 'granted' as PermissionState,
  exact: true,
  limit: 300,
  /** Sounds the phone refuses, by channel. */
  refused: new Set<string>(),
  removeUnusedSounds: jest.fn(async (_: AlertSound[]) => undefined),
  dismissOldAlerts: jest.fn(async (_: Date) => undefined),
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
  dismissOldAlerts: (now: Date) => mockPlatform.dismissOldAlerts(now),
  get MAX_SCHEDULED() {
    return mockPlatform.limit;
  },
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
    hour24: false,
    color: 'cobalt',
    now: new Date('2026-03-10T10:00:00Z'),
    ...overrides,
  };
}

beforeEach(() => {
  mockPlatform.permission = 'granted';
  mockPlatform.exact = true;
  mockPlatform.limit = 300;
  mockPlatform.refused.clear();
  mockPlatform.removeUnusedSounds.mockReset().mockResolvedValue(undefined);
  mockSetAlerts.mockReset();
  mockPlatform.dismissOldAlerts.mockReset().mockResolvedValue(undefined);
});

describe('syncNotifications', () => {
  it('schedules a month of alerts with text in the chosen language', async () => {
    const { syncNotifications } = freshSync();
    const scheduler = new FakeScheduler();
    const result = await syncNotifications(input(), scheduler);
    expect(result.scheduled.length).toBeGreaterThanOrEqual(29 * 5);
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

  it('writes the alerts again, at the same times, when the phone changes its clock', async () => {
    const { syncNotifications } = freshSync();
    const scheduler = new FakeScheduler();
    const planned = () =>
      [...scheduler.requests.values()].map(({ id, fireAt }) => [id, fireAt.getTime()]);
    const first = await syncNotifications(input(), scheduler);
    const before = planned();
    const changed = await syncNotifications(input({ hour24: true }), scheduler);
    expect(changed).toMatchObject({ scheduled: first.scheduled, cancelled: [], kept: [] });
    expect(planned()).toEqual(before);
    const isha = [...scheduler.requests.values()].find((r) => r.id.startsWith('prayer:isha:'));
    expect(isha?.body).toMatch(/ (19|20):\d{2}\./);
    const again = await syncNotifications(input({ hour24: true }), scheduler);
    expect(again.scheduled).toEqual([]);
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

  it('sets the whole plan again on the first sync of a process, then only changes', async () => {
    const scheduler = new FakeScheduler();
    const first = await freshSync().syncNotifications(input(), scheduler);

    const sync = freshSync();
    const again = await sync.syncNotifications(input(), scheduler);
    expect(again.scheduled).toEqual(first.scheduled);

    const later = await sync.syncNotifications(input(), scheduler);
    expect(later.scheduled).toEqual([]);
    expect(later.kept).toEqual(first.scheduled);
  });

  it.each([
    ['in one process', 0],
    ['in one process, not opened again', 40],
    ['in a new process each day', 1],
  ])('delivers every alert after a force-stop dropped the alarms, %s', async (_, mode) => {
    const DAY = 24 * 60 * 60_000;
    const start = Date.parse('2026-03-10T00:30:00Z');
    const phone = new FakePhone();
    await freshSync().syncNotifications(input({ now: new Date(start) }), phone);
    phone.forceStop();

    let sync = freshSync();
    const perDay: number[] = [];
    for (let day = 0; day < 28; day++) {
      if (day > 0 && mode === 1) sync = freshSync();
      if (day === 0 || mode < 40) {
        await sync.syncNotifications(input({ now: new Date(start + day * DAY) }), phone);
      }
      const before = phone.delivered.length;
      phone.passUntil(start + (day + 1) * DAY);
      perDay.push(phone.delivered.length - before);
    }
    expect(perDay).toEqual(perDay.map(() => 5));
    expect(new Set(phone.delivered).size).toBe(phone.delivered.length);
  });

  describe('ten minutes after Dhuhr', () => {
    // Dhuhr in Mecca is at 12:31 on this day, 09:31 UTC.
    const DHUHR = 'prayer:dhuhr:2026-03-10';
    const before = input({ now: new Date('2026-03-10T09:00:00Z') });
    const after = input({ now: new Date('2026-03-10T09:41:00Z') });

    it.each([
      ['the same process', (sync: SyncModule) => sync],
      ['a new process', () => freshSync()],
    ])('leaves an alert that Android has yet to deliver alone, in %s', async (_, next) => {
      const scheduler = new FakeScheduler();
      const sync = freshSync();
      await sync.syncNotifications(before, scheduler);
      expect(scheduler.store.has(DHUHR)).toBe(true);
      scheduler.calls = [];
      const result = await next(sync).syncNotifications(after, scheduler);
      expect(result.late).toEqual([DHUHR]);
      expect(scheduler.calls.filter((call) => call.endsWith(DHUHR))).toEqual([]);
      // Its channel may be one no longer chosen.
      expect(mockPlatform.removeUnusedSounds).toHaveBeenCalledTimes(1);
    });

    it('does not send again one that was delivered', async () => {
      const scheduler = new FakeScheduler();
      const { syncNotifications } = freshSync();
      await syncNotifications(before, scheduler);
      // The library drops an alert from its list as it is shown, or at a restart of the phone.
      scheduler.store.delete(DHUHR);
      scheduler.calls = [];
      await syncNotifications(after, scheduler);
      expect(scheduler.calls.filter((call) => call.endsWith(DHUHR))).toEqual([]);
    });

    it.each([
      // Dhuhr is at 11:50 there, so the alert set for Mecca's is of no use.
      ['the place', { location: { ...MECCA, latitude: 26.4207, longitude: 50.0888 } }],
      [
        'the time before the prayer',
        {
          preferences: {
            ...before.preferences,
            prayers: {
              ...before.preferences.prayers,
              dhuhr: { enabled: true, offsetMinutes: -10 },
            },
          },
        },
      ],
    ])('cancels it when a change of %s gives it another time', async (_, change) => {
      const phone = new FakePhone();
      const { syncNotifications } = freshSync();
      await syncNotifications(before, phone);
      const result = await syncNotifications({ ...after, ...change }, phone);
      expect(result).toMatchObject({ late: [], cancelled: [DHUHR] });
      expect(phone.alarms.has(DHUHR)).toBe(false);
    });

    it('still cancels it when alerts are turned off', async () => {
      const scheduler = new FakeScheduler();
      const { syncNotifications } = freshSync();
      await syncNotifications(before, scheduler);
      await syncNotifications({ ...after, preferences: DEFAULT_NOTIFICATIONS }, scheduler);
      expect(scheduler.store.size).toBe(0);
    });
  });

  it('leaves an alert alone whose time comes while the sync runs', async () => {
    const DHUHR = 'prayer:dhuhr:2026-03-10';
    const time = jest.spyOn(Date, 'now').mockReturnValue(0);
    const phone = new FakePhone();
    await freshSync().syncNotifications(input({ now: new Date('2026-03-10T09:00:00Z') }), phone);
    phone.calls = [];
    const scheduled = phone.scheduled.bind(phone);
    phone.scheduled = async () => {
      time.mockReturnValue(20_000);
      return scheduled();
    };
    // Ten seconds before it. A new process and a new colour both set every alert again.
    const result = await freshSync().syncNotifications(
      input({ now: new Date('2026-03-10T09:30:50Z'), color: 'maroon' }),
      phone,
    );
    time.mockRestore();
    expect(result.late).toEqual([DHUHR]);
    expect(phone.calls.filter((call) => call.endsWith(DHUHR))).toEqual([]);
    expect(phone.alarms.has(DHUHR)).toBe(true);
    expect(result.scheduled.length).toBeGreaterThan(100);
  });

  it('clears old alerts after each sync, and succeeds when that fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { syncNotifications } = freshSync();
    mockPlatform.dismissOldAlerts.mockRejectedValue(new Error('no'));
    const result = await syncNotifications(input(), new FakeScheduler());
    expect(result.scheduled.length).toBeGreaterThan(0);
    expect(mockPlatform.dismissOldAlerts).toHaveBeenCalledWith(input().now);
    warn.mockRestore();
  });

  it.each([
    ['ar', ar, /[٠-٩۰-۹]/],
    ['en', en, /[؀-ۿ]/],
  ] as const)('writes whole texts with the time in them, in %s', async (language, strings, not) => {
    const scheduler = new FakeScheduler();
    const preferences = structuredClone(DEFAULT_NOTIFICATIONS);
    preferences.enabled = true;
    preferences.prayers.sunrise.enabled = true;
    preferences.prayers.fajr.offsetMinutes = -10;
    preferences.prayers.isha.offsetMinutes = 75;
    for (const reminder of Object.values(preferences.reminders)) reminder.enabled = true;
    await freshSync().syncNotifications(input({ language, preferences }), scheduler);

    const requests = [...scheduler.requests.values()];
    const [names, reminders] = [strings.prayers, strings.notifications.reminders];
    const kinds = new Set(requests.map((r) => r.title));
    expect(kinds).toEqual(new Set([...Object.values(names), ...Object.values(reminders)]));
    for (const { id, title, body } of requests) {
      expect(`${title} ${body}`).not.toMatch(/[{}]|undefined/);
      expect(`${title} ${body}`).not.toMatch(not);
      if (id.startsWith('prayer:')) expect(body).toMatch(/\b\d{1,2}:\d{2}\b/);
    }
    const body = (kind: string) => requests.find((r) => r.id.startsWith(kind))?.body;
    expect(body('prayer:fajr:')).toContain(durationWords(0, 10, language));
    expect(body('prayer:isha:')).toContain(durationWords(1, 15, language));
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

  describe('when settings change while a sync runs', () => {
    /** Calls back once, as the given number of alerts have been set. */
    function during(phone: FakePhone, count: number, change: () => void) {
      const schedule = phone.schedule.bind(phone);
      let left = count;
      phone.schedule = async (request, signature) => {
        await schedule(request, signature);
        left -= 1;
        if (left === 0) change();
      };
    }
    const colors = (phone: FakePhone) => [...phone.requests.values()].map((r) => r.color);

    it('stops it, and one more sync does the rest with the last of them', async () => {
      const { syncNotifications, onSynced } = freshSync();
      const phone = new FakePhone();
      const { scheduled: all } = await syncNotifications(input(), phone);
      const finished = jest.fn();
      onSynced(finished);
      mockSetAlerts.mockClear();
      mockPlatform.removeUnusedSounds.mockClear();
      phone.calls = [];

      const changes: ReturnType<SyncModule['syncNotifications']>[] = [];
      let halfway: string[] = [];
      during(phone, 10, () => {
        halfway = colors(phone);
        for (const color of ['plum', 'maroon', 'teal'] as const) {
          changes.push(syncNotifications(input({ color }), phone));
        }
      });
      const first = await syncNotifications(input({ color: 'maroon' }), phone);
      // It answers once the phone is up to date, not when it stops.
      const teal = new FakeScheduler();
      await freshSync().syncNotifications(input({ color: 'teal' }), teal);
      expect(phone.store).toEqual(teal.store);
      expect(first).toMatchObject({ scheduled: all, stopped: false });
      expect(await Promise.all(changes)).toEqual([first, first, first]);

      // The soonest ten were changed, and the others were still there.
      expect(halfway).toHaveLength(all.length);
      expect(new Set(halfway.slice(0, 10))).toEqual(new Set(['#7A1F33']));
      expect(new Set(halfway.slice(10))).toEqual(new Set(['#1C3799']));
      expect(phone.calls).toEqual([...all.slice(0, 10), ...all].map((id) => `schedule ${id}`));
      expect(finished).toHaveBeenCalledTimes(2);
      expect(mockSetAlerts).toHaveBeenCalledTimes(2);
      expect(mockPlatform.removeUnusedSounds).toHaveBeenCalledTimes(2);
    });

    it('still sets every alarm again when the first sync of a process was stopped', async () => {
      const phone = new FakePhone();
      const { scheduled: all } = await freshSync().syncNotifications(input(), phone);
      phone.forceStop();
      const { syncNotifications } = freshSync();
      during(phone, 10, () => void syncNotifications(input(), phone));
      await syncNotifications(input(), phone);
      expect([...phone.alarms.keys()].sort()).toEqual([...all].sort());
    });

    it('does not stop it when an action comes before the next sync', async () => {
      const { syncNotifications, afterSyncs } = freshSync();
      const phone = new FakePhone();
      let atAction: string[] = [];
      let later: Promise<unknown> | undefined;
      during(phone, 10, () => {
        void afterSyncs(async () => {
          atAction = colors(phone);
        });
        later = syncNotifications(input({ color: 'maroon' }), phone);
      });
      const first = await syncNotifications(input(), phone);
      expect(first.scheduled.length).toBeGreaterThan(100);
      await later;
      expect(atAction).toHaveLength(first.scheduled.length);
      expect(new Set(atAction)).toEqual(new Set(['#1C3799']));
      expect(new Set(colors(phone))).toEqual(new Set(['#7A1F33']));
    });

    it('sets all alerts again when they are turned off and on at once', async () => {
      const { syncNotifications } = freshSync();
      const phone = new FakePhone();
      const { scheduled: all } = await syncNotifications(input(), phone);
      mockSetAlerts.mockClear();
      phone.calls = [];
      const cancelAll = phone.cancelAll.bind(phone);
      let again: Promise<unknown> | undefined;
      phone.cancelAll = async () => {
        await cancelAll();
        again = syncNotifications(input(), phone);
      };
      await syncNotifications(input({ preferences: DEFAULT_NOTIFICATIONS }), phone);
      await again;
      // Off in one step: nothing in between leaves some of the days on.
      expect(phone.calls).toEqual(['cancel all', ...all.map((id) => `schedule ${id}`)]);
      expect([...phone.alarms.keys()].sort()).toEqual([...all].sort());
      expect(mockSetAlerts.mock.calls.map(([times]) => times.length)).toEqual([0, all.length]);
    });
  });

  it('never has more scheduled than the phone keeps while the plan changes', async () => {
    mockPlatform.limit = 64;
    const { syncNotifications } = freshSync();
    const phone = new FakePhone();
    await syncNotifications(input(), phone);
    const sizes: number[] = [];
    const schedule = phone.schedule.bind(phone);
    phone.schedule = async (request, signature) => {
      await schedule(request, signature);
      sizes.push(phone.store.size);
    };
    const preferences = structuredClone(DEFAULT_NOTIFICATIONS);
    preferences.enabled = true;
    preferences.prayers.sunrise.enabled = true;
    for (const reminder of Object.values(preferences.reminders)) reminder.enabled = true;
    const result = await syncNotifications(input({ preferences }), phone);
    expect(result.scheduled.length).toBeGreaterThan(20);
    expect(new Set(sizes)).toEqual(new Set([64]));
  });

  it('runs a sync asked for after an action after it, not with one before it', async () => {
    const { syncNotifications, afterSyncs } = freshSync();
    const scheduler = new FakeScheduler();
    const colors = () => new Set([...scheduler.requests.values()].map((r) => r.color));
    let during: Set<string> | undefined;
    await Promise.all([
      syncNotifications(input(), scheduler),
      afterSyncs(async () => {
        during = colors();
      }),
      syncNotifications(input({ color: 'maroon' }), scheduler),
    ]);
    expect(during).toEqual(new Set(['#1C3799']));
    expect(colors()).toEqual(new Set(['#7A1F33']));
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
    // Once it runs: a sync that still waits is joined by the next one.
    await Promise.resolve();
    const next = syncNotifications(input(), scheduler).then((r) =>
      order.push(`second scheduled ${r.scheduled.length > 0}`),
    );
    await Promise.all([failing, next]);
    expect(order).toEqual(['first failed', 'second scheduled true']);
    expect(finished).toHaveBeenCalledTimes(2);
  });
});
