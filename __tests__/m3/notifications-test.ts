/**
 * @jest-environment node
 */
import { requestFor, CHANNELS, type Translate } from '@/features/notifications/domain/content';
import { HORIZON_DAYS, justDue, planNotifications } from '@/features/notifications/domain/plan';
import {
  DEFAULT_NOTIFICATIONS,
  normalizePreferences,
  type NotificationPreferences,
} from '@/features/notifications/domain/preferences';
import {
  reconcile,
  signatureOf,
  type NotificationRequest,
} from '@/features/notifications/domain/reconcile';
import {
  adhanProvider,
  PRAYER_NAMES,
  type PrayerCalculationProvider,
} from '@/features/prayer/domain/prayer-calculation';
import { instantAt, zonedParts, type CalendarDate } from '@/features/prayer/domain/zoned-date';
import type { CalculationSettings, PrayerName, UserLocation } from '@/state/settings-types';

import { FakeScheduler } from '../helpers/fake-scheduler';

const CALCULATION: CalculationSettings = {
  methodId: 'UmmAlQura',
  asrMethod: 'standard',
  highLatitudeRule: 'recommended',
  adjustmentsMinutes: {},
};

function place(timeZone: string, latitude = 21.4225, longitude = 39.8262): UserLocation {
  return {
    latitude,
    longitude,
    timeZone,
    cityId: null,
    countryCode: null,
    displayName: 'test',
    displayNameAr: null,
    source: 'manual',
  };
}

/** Local clock times for a fake day, in minutes after midnight. */
const FAKE_TIMES: Record<PrayerName, number | null> = {
  fajr: 5 * 60,
  sunrise: 6 * 60 + 20,
  dhuhr: 12 * 60,
  asr: 15 * 60 + 30,
  maghrib: 18 * 60,
  isha: 23 * 60 + 50,
};

function fakeProvider(times = FAKE_TIMES): PrayerCalculationProvider {
  return {
    daily(p, date) {
      return {
        date,
        times: PRAYER_NAMES.map((prayer) => {
          const minutes = times[prayer];
          return { prayer, time: minutes === null ? null : instantAt(date, minutes, p.timeZone) };
        }),
      };
    },
  };
}

function prefs(change: (p: NotificationPreferences) => void = () => {}): NotificationPreferences {
  const p = structuredClone(DEFAULT_NOTIFICATIONS);
  p.enabled = true;
  change(p);
  return p;
}

function at(date: CalendarDate, hour: number, minute: number, timeZone: string): Date {
  return instantAt(date, hour * 60 + minute, timeZone);
}

const RIYADH = 'Asia/Riyadh';
const NEW_YORK = 'America/New_York';
const MARCH_10: CalendarDate = { year: 2026, month: 3, day: 10 };

describe('instantAt', () => {
  it('reads a clock time in a zone without daylight saving', () => {
    expect(instantAt(MARCH_10, 13 * 60, RIYADH).toISOString()).toBe('2026-03-10T10:00:00.000Z');
  });

  it('places a time in a spring-forward gap as far past the gap as it was into it', () => {
    // New York skips 02:00 to 03:00 on 8 March 2026; 02:30 becomes 03:30 EDT.
    const ny = instantAt({ year: 2026, month: 3, day: 8 }, 2 * 60 + 30, NEW_YORK);
    expect(ny.toISOString()).toBe('2026-03-08T07:30:00.000Z');
    // London skips 01:00 to 02:00 on 29 March 2026; 01:30 becomes 02:30 BST.
    const london = instantAt({ year: 2026, month: 3, day: 29 }, 90, 'Europe/London');
    expect(london.toISOString()).toBe('2026-03-29T01:30:00.000Z');
  });

  it('takes the first reading when the clock repeats an hour', () => {
    // New York reads 01:30 twice on 1 November 2026: first in EDT (05:30 UTC).
    const ny = instantAt({ year: 2026, month: 11, day: 1 }, 90, NEW_YORK);
    expect(ny.toISOString()).toBe('2026-11-01T05:30:00.000Z');
    // London reads 01:30 twice on 25 October 2026: first in BST (00:30 UTC).
    const london = instantAt({ year: 2026, month: 10, day: 25 }, 90, 'Europe/London');
    expect(london.toISOString()).toBe('2026-10-25T00:30:00.000Z');
  });

  it('handles a zone that skips midnight and the southern hemisphere', () => {
    // Santiago skips 00:00 to 01:00 on 6 September 2026; 00:30 becomes 01:30.
    const santiago = instantAt({ year: 2026, month: 9, day: 6 }, 30, 'America/Santiago');
    expect(santiago.toISOString()).toBe('2026-09-06T04:30:00.000Z');
    // Sydney reads 02:30 twice on 5 April 2026: first in AEDT (+11).
    const sydney = instantAt({ year: 2026, month: 4, day: 5 }, 150, 'Australia/Sydney');
    expect(sydney.toISOString()).toBe('2026-04-04T15:30:00.000Z');
  });

  it('keeps ordinary times on daylight-saving days', () => {
    const day = { year: 2026, month: 3, day: 8 };
    expect(instantAt(day, 60, NEW_YORK).toISOString()).toBe('2026-03-08T06:00:00.000Z');
    expect(instantAt(day, 4 * 60, NEW_YORK).toISOString()).toBe('2026-03-08T08:00:00.000Z');
  });
});

describe('normalizePreferences', () => {
  it('falls back to the defaults for anything unreadable', () => {
    expect(normalizePreferences(undefined)).toEqual(DEFAULT_NOTIFICATIONS);
    expect(normalizePreferences('nonsense')).toEqual(DEFAULT_NOTIFICATIONS);
    expect(normalizePreferences({ prayers: 3, reminders: null })).toEqual(DEFAULT_NOTIFICATIONS);
  });

  it('keeps valid values and clamps out-of-range ones', () => {
    const result = normalizePreferences({
      enabled: true,
      prayers: { fajr: { enabled: false, offsetMinutes: -500 }, isha: { offsetMinutes: 12.4 } },
      reminders: {
        morning: { enabled: true, mode: 'clock', offsetMinutes: 999, clockMinutes: 5000 },
        sleep: { mode: 'sometimes', offsetMinutes: -5 },
      },
    });
    expect(result.enabled).toBe(true);
    expect(result.prayers.fajr).toEqual({ enabled: false, offsetMinutes: -60 });
    expect(result.prayers.isha).toEqual({ enabled: true, offsetMinutes: 12 });
    expect(result.prayers.sunrise).toEqual(DEFAULT_NOTIFICATIONS.prayers.sunrise);
    expect(result.reminders.morning).toEqual({
      enabled: true,
      mode: 'clock',
      offsetMinutes: 180,
      clockMinutes: 24 * 60 - 1,
    });
    expect(result.reminders.sleep.mode).toBe(DEFAULT_NOTIFICATIONS.reminders.sleep.mode);
    expect(result.reminders.sleep.offsetMinutes).toBe(0);
  });

  it('starts with everything off and sunrise excluded', () => {
    expect(DEFAULT_NOTIFICATIONS.enabled).toBe(false);
    expect(DEFAULT_NOTIFICATIONS.prayers.sunrise.enabled).toBe(false);
    for (const r of Object.values(DEFAULT_NOTIFICATIONS.reminders)) expect(r.enabled).toBe(false);
  });
});

describe('planNotifications', () => {
  const base = {
    provider: fakeProvider(),
    location: place(RIYADH),
    calculation: CALCULATION,
    limit: Infinity,
  };

  it('plans nothing while the master switch is off', () => {
    const preferences = prefs((p) => (p.enabled = false));
    expect(planNotifications({ ...base, preferences, now: at(MARCH_10, 13, 0, RIYADH) })).toEqual(
      [],
    );
  });

  it('plans the rest of today and the next 29 days, soonest first', () => {
    const plan = planNotifications({
      ...base,
      preferences: prefs(),
      now: at(MARCH_10, 13, 0, RIYADH),
    });
    // Asr, Maghrib and Isha today, then five prayers on each of 29 days. Sunrise is off.
    expect(plan).toHaveLength(3 + 29 * 5);
    expect(plan.slice(0, 4).map((n) => n.id)).toEqual([
      'prayer:asr:2026-03-10',
      'prayer:maghrib:2026-03-10',
      'prayer:isha:2026-03-10',
      'prayer:fajr:2026-03-11',
    ]);
    expect(plan.at(-1)?.id).toBe('prayer:isha:2026-04-08');
    const times = plan.map((n) => n.fireAt.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(new Set(plan.map((n) => n.id)).size).toBe(plan.length);
  });

  it('gives the same IDs when planned again later', () => {
    const preferences = prefs();
    const first = planNotifications({ ...base, preferences, now: at(MARCH_10, 13, 0, RIYADH) });
    const later = planNotifications({ ...base, preferences, now: at(MARCH_10, 16, 0, RIYADH) });
    expect(later.map((n) => n.id)).toEqual(
      first.filter((n) => n.fireAt > at(MARCH_10, 16, 0, RIYADH)).map((n) => n.id),
    );
  });

  it('applies offsets to the alert but keeps the prayer time', () => {
    const preferences = prefs((p) => {
      p.prayers.fajr.offsetMinutes = -10;
      p.prayers.dhuhr.offsetMinutes = 15;
    });
    const plan = planNotifications({ ...base, preferences, now: at(MARCH_10, 0, 0, RIYADH) });
    const fajr = plan.find((n) => n.id === 'prayer:fajr:2026-03-10');
    const dhuhr = plan.find((n) => n.id === 'prayer:dhuhr:2026-03-10');
    expect(fajr?.kind === 'prayer' && fajr.prayerTime).toEqual(at(MARCH_10, 5, 0, RIYADH));
    expect(fajr?.fireAt).toEqual(at(MARCH_10, 4, 50, RIYADH));
    expect(dhuhr?.fireAt).toEqual(at(MARCH_10, 12, 15, RIYADH));
  });

  it("keeps yesterday's Isha alert when it falls after midnight", () => {
    const preferences = prefs((p) => (p.prayers.isha.offsetMinutes = 30));
    const plan = planNotifications({ ...base, preferences, now: at(MARCH_10, 0, 5, RIYADH) });
    expect(plan[0]?.id).toBe('prayer:isha:2026-03-09');
    expect(plan[0]?.fireAt).toEqual(at(MARCH_10, 0, 20, RIYADH));
  });

  it('skips a prayer the calculation could not give', () => {
    const provider = fakeProvider({ ...FAKE_TIMES, isha: null });
    const plan = planNotifications({
      ...base,
      provider,
      preferences: prefs(),
      now: at(MARCH_10, 0, 0, RIYADH),
    });
    expect(plan.some((n) => n.id.startsWith('prayer:isha:'))).toBe(false);
  });

  it('follows the anchor prayer or a clock time for reminders', () => {
    const preferences = prefs((p) => {
      p.reminders.morning = { ...p.reminders.morning, enabled: true, offsetMinutes: 45 };
      p.reminders.evening = { ...p.reminders.evening, enabled: true, mode: 'clock' };
    });
    const plan = planNotifications({ ...base, preferences, now: at(MARCH_10, 0, 0, RIYADH) });
    expect(plan.find((n) => n.id === 'reminder:morning:2026-03-10')?.fireAt).toEqual(
      at(MARCH_10, 5, 45, RIYADH),
    );
    expect(plan.find((n) => n.id === 'reminder:evening:2026-03-10')?.fireAt).toEqual(
      at(MARCH_10, 17, 0, RIYADH),
    );
    expect(plan.some((n) => n.id.startsWith('reminder:sleep:'))).toBe(false);
  });

  it('keeps a clock reminder on the same local time across a daylight-saving change', () => {
    const preferences = prefs((p) => {
      for (const prayer of PRAYER_NAMES) p.prayers[prayer].enabled = false;
      p.reminders.sleep.enabled = true;
    });
    const plan = planNotifications({
      ...base,
      location: place(NEW_YORK, 40.7128, -74.006),
      preferences,
      now: at({ year: 2026, month: 3, day: 5 }, 12, 0, NEW_YORK),
    });
    expect(plan).toHaveLength(HORIZON_DAYS);
    for (const n of plan) {
      const local = zonedParts(n.fireAt, NEW_YORK);
      expect([local.hour, local.minute]).toEqual([22, 0]);
    }
  });

  it.each([
    // Set to half past midnight the evening before: it comes this very night.
    [at(MARCH_10, 21, 0, RIYADH), '2026-03-11'],
    [at(MARCH_10, 0, 10, RIYADH), '2026-03-10'],
    [at(MARCH_10, 0, 40, RIYADH), '2026-03-11'],
  ])('plans a reminder after midnight for its own day, from %s', (now, first) => {
    const preferences = prefs((p) => {
      for (const prayer of PRAYER_NAMES) p.prayers[prayer].enabled = false;
      p.reminders.sleep = { ...p.reminders.sleep, enabled: true, clockMinutes: 30 };
    });
    const [next] = planNotifications({ ...base, preferences, now });
    expect(next!.id).toBe(`reminder:sleep:${first}`);
    expect(next!.fireAt.getTime() - now.getTime()).toBeLessThan(24 * 60 * 60_000);
    expect(zonedParts(next!.fireAt, RIYADH)).toMatchObject({ hour: 0, minute: 30 });
  });

  it('stops at the cap, keeping the soonest', () => {
    const preferences = prefs((p) => {
      p.prayers.sunrise.enabled = true;
      for (const r of Object.values(p.reminders)) r.enabled = true;
    });
    const now = at(MARCH_10, 0, 0, RIYADH);
    const all = planNotifications({ ...base, preferences, now });
    const capped = planNotifications({ ...base, preferences, now, limit: 64 });
    expect(all.length).toBeGreaterThan(64);
    expect(capped).toEqual(all.slice(0, 64));
  });

  it('works with the real calculation in a far-from-solar-time zone', () => {
    const plan = planNotifications({
      provider: adhanProvider,
      location: place('Pacific/Apia', -13.8333, -171.75),
      calculation: { ...CALCULATION, methodId: 'MuslimWorldLeague' },
      preferences: prefs(),
      now: new Date('2026-03-10T00:00:00Z'),
      limit: Infinity,
    });
    expect(plan.length).toBeGreaterThanOrEqual(29 * 5);
    for (const n of plan) {
      if (n.kind !== 'prayer') continue;
      const [, , key] = n.id.split(':');
      const local = zonedParts(n.prayerTime, 'Pacific/Apia');
      const day = `${local.year}-${String(local.month).padStart(2, '0')}-${String(local.day).padStart(2, '0')}`;
      expect(day).toBe(key);
    }
  });
});

describe('justDue', () => {
  const base = { provider: fakeProvider(), location: place(RIYADH), calculation: CALCULATION };

  it.each([
    ['at its minute', 12, 0, ['prayer:dhuhr:2026-03-10']],
    ['an hour late', 13, 0, ['prayer:dhuhr:2026-03-10']],
    ['long past', 13, 6, []],
    ['before its time', 11, 59, []],
    ["yesterday's, after midnight", 0, 20, ['prayer:isha:2026-03-09']],
  ])('names an alert %s', (_, hour, minute, ids) => {
    const now = at(MARCH_10, hour, minute, RIYADH);
    expect([...justDue({ ...base, preferences: prefs(), now }).keys()]).toEqual(ids);
  });

  it('gives the time it was planned for', () => {
    const preferences = prefs((p) => (p.prayers.dhuhr.offsetMinutes = 5));
    const now = at(MARCH_10, 12, 10, RIYADH);
    expect([...justDue({ ...base, preferences, now })]).toEqual([
      ['prayer:dhuhr:2026-03-10', at(MARCH_10, 12, 5, RIYADH).getTime()],
    ]);
  });

  it('leaves out an alert that is turned off', () => {
    const preferences = prefs((p) => (p.prayers.dhuhr.enabled = false));
    const now = at(MARCH_10, 12, 10, RIYADH);
    expect(justDue({ ...base, preferences, now }).size).toBe(0);
  });
});

describe('reconcile', () => {
  const EXACT = { exact: true };

  function request(id: string, minute: number, body = 'body'): NotificationRequest {
    return {
      id,
      fireAt: new Date(Date.UTC(2026, 2, 10, 12, minute)),
      title: 'title',
      body,
      channelId: CHANNELS.prayers,
      color: '#1C3799',
    };
  }

  it('schedules new, keeps current, replaces changed and cancels unwanted', async () => {
    const scheduler = new FakeScheduler();
    const a = request('prayer:fajr:2026-03-10', 0);
    const b = request('prayer:dhuhr:2026-03-10', 1);
    const c = request('reminder:sleep:2026-03-10', 2);
    await reconcile(scheduler, [a, b, c], EXACT);
    expect(scheduler.store.size).toBe(3);

    scheduler.calls = [];
    const changedB = request(b.id, 1, 'new body');
    const d = request('prayer:asr:2026-03-10', 3);
    const result = await reconcile(scheduler, [a, changedB, d], EXACT);
    expect(result).toEqual({
      scheduled: [b.id, d.id],
      cancelled: [c.id],
      kept: [a.id],
      late: [],
      stopped: false,
    });
    expect(scheduler.store.get(b.id)).toBe(signatureOf(changedB, true));
    expect([...scheduler.store.keys()].sort()).toEqual([a.id, b.id, d.id].sort());
  });

  it('does nothing when the schedule is already current', async () => {
    const scheduler = new FakeScheduler();
    const wanted = [request('prayer:fajr:2026-03-10', 0), request('prayer:isha:2026-03-10', 5)];
    await reconcile(scheduler, wanted, EXACT);
    scheduler.calls = [];
    await reconcile(scheduler, wanted, EXACT);
    expect(scheduler.calls).toEqual([]);
  });

  it('reschedules entries saved without a signature', async () => {
    const scheduler = new FakeScheduler();
    const a = request('prayer:fajr:2026-03-10', 0);
    scheduler.store.set(a.id, null);
    expect((await reconcile(scheduler, [a], EXACT)).scheduled).toEqual([a.id]);
  });

  it('leaves notifications it did not plan alone', async () => {
    const scheduler = new FakeScheduler();
    scheduler.store.set('test', null);
    scheduler.store.set('prayer:fajr:2026-03-09', 'old');
    await reconcile(scheduler, [], EXACT);
    expect([...scheduler.store.keys()]).toEqual(['test']);
  });

  it('sets current ones again when told to, as after a force-stop', async () => {
    const scheduler = new FakeScheduler();
    const wanted = [0, 5, 6].map((minute) => request(`prayer:fajr:2026-03-1${minute}`, minute));
    await reconcile(scheduler, wanted, EXACT);
    const result = await reconcile(scheduler, wanted, { exact: true, force: true });
    expect(result.scheduled).toEqual(wanted.map((w) => w.id));
  });

  it('cancels all in one step when none is wanted, but never the ones it did not plan', async () => {
    const scheduler = new FakeScheduler();
    const planned = [request('prayer:fajr:2026-03-10', 0), request('prayer:asr:2026-03-10', 1)];
    await reconcile(scheduler, planned, EXACT);
    scheduler.calls = [];
    expect((await reconcile(scheduler, [], EXACT)).cancelled).toEqual(planned.map(({ id }) => id));
    expect(scheduler.calls).toEqual(['cancel all']);

    await reconcile(scheduler, planned, EXACT);
    scheduler.store.set('test-notification', null);
    await reconcile(scheduler, [], EXACT);
    expect([...scheduler.store.keys()]).toEqual(['test-notification']);
  });

  it('works soonest first, cancelling too, and stops when asked', async () => {
    const [a, b, c, d] = [0, 1, 2, 3].map((n) => request(`prayer:fajr:2026-03-1${n}`, n * 10));
    const scheduler = new FakeScheduler();
    await reconcile(scheduler, [d!, b!, a!], EXACT);
    const wanted = [request(a!.id, 0, 'new'), c!, request(d!.id, 30, 'new')];
    const order = [
      `schedule ${a!.id}`,
      `cancel ${b!.id}`,
      `schedule ${c!.id}`,
      `schedule ${d!.id}`,
    ];
    for (const count of [0, 1, 2, 3, 4]) {
      const phone = new FakeScheduler();
      phone.store = new Map(scheduler.store);
      const stop = () => phone.calls.length === count;
      const result = await reconcile(phone, wanted, { exact: true, stop });
      expect(phone.calls).toEqual(order.slice(0, count));
      expect(result.stopped).toBe(count < 4);
    }
  });

  it('makes room for new ones at the far end', async () => {
    const [a, b, c, d] = [0, 1, 2, 3].map((n) => request(`prayer:fajr:2026-03-1${n}`, n * 10));
    const scheduler = new FakeScheduler();
    await reconcile(scheduler, [b!, c!, d!], EXACT);
    scheduler.calls = [];
    const result = await reconcile(scheduler, [a!, b!], { exact: true, limit: 3 });
    expect(scheduler.calls).toEqual([`cancel ${d!.id}`, `schedule ${a!.id}`, `cancel ${c!.id}`]);
    expect(result).toMatchObject({ kept: [b!.id], cancelled: [d!.id, c!.id] });
  });

  describe('with an alert whose time has come', () => {
    const a = request('prayer:dhuhr:2026-03-10', 0);
    const next = request('prayer:asr:2026-03-10', 30);
    const now = new Date(Date.UTC(2026, 2, 10, 12, 10));
    const due = new Map([[a.id, a.fireAt.getTime()]]);
    const clock = () => now.getTime();

    it.each([
      ['as it was', true],
      ['after exact timing changed', false],
    ])('leaves it to be delivered, neither cancelled nor set again, %s', async (_, exact) => {
      const scheduler = new FakeScheduler();
      await reconcile(scheduler, [a, next], { exact: true });
      scheduler.calls = [];
      const result = await reconcile(scheduler, [next], { exact, force: true, due });
      expect(result.late).toEqual([a.id]);
      expect(scheduler.calls).toEqual([`schedule ${next.id}`]);
      expect(scheduler.requests.get(a.id)).toBe(a);
    });

    it.each([
      ['set for a minute later, as after a move of some streets', 1, [a.id], []],
      ['set for three minutes later', 3, [], [a.id]],
    ])('goes by its time when %s', async (_, minutes, late, cancelled) => {
      const scheduler = new FakeScheduler();
      const old = { ...a, fireAt: new Date(a.fireAt.getTime() + minutes * 60_000) };
      await reconcile(scheduler, [old], EXACT);
      expect(await reconcile(scheduler, [next], { exact: true, due })).toMatchObject({
        late,
        cancelled,
      });
    });

    it('cancels it once it is no longer due, or was turned off', async () => {
      const scheduler = new FakeScheduler();
      await reconcile(scheduler, [a], EXACT);
      const result = await reconcile(scheduler, [], { exact: true, due: new Map() });
      expect(result).toMatchObject({ cancelled: [a.id], late: [] });
    });

    it.each([
      ['later', 30],
      ['earlier', -5],
    ])('cancels one still scheduled for %s than the settings now say', async (_, minute) => {
      const scheduler = new FakeScheduler();
      await reconcile(scheduler, [request(a.id, minute)], EXACT);
      expect(await reconcile(scheduler, [], { exact: true, due })).toMatchObject({
        cancelled: [a.id],
        late: [],
      });
    });

    it('does not set one whose time came since it was planned', async () => {
      const scheduler = new FakeScheduler();
      await reconcile(scheduler, [a], EXACT);
      scheduler.calls = [];
      const options = { exact: true, force: true, clock };
      const result = await reconcile(scheduler, [a, next], options);
      expect(result).toMatchObject({ late: [a.id], scheduled: [next.id] });
      expect(scheduler.calls).toEqual([`schedule ${next.id}`]);

      // Nor one that is not there, or that is still set for another time.
      expect(await reconcile(new FakeScheduler(), [a], options)).toMatchObject({
        late: [],
        scheduled: [],
      });
      scheduler.store.set(a.id, signatureOf(request(a.id, 50), true));
      expect((await reconcile(scheduler, [a, next], options)).cancelled).toEqual([a.id]);
    });

    it('moves it when the settings now say later', async () => {
      const scheduler = new FakeScheduler();
      await reconcile(scheduler, [a], EXACT);
      const moved = request(a.id, 40);
      const result = await reconcile(scheduler, [moved], { exact: true, due });
      expect(result).toMatchObject({ scheduled: [a.id], late: [] });
      expect(scheduler.requests.get(a.id)).toBe(moved);
    });
  });

  it('sets the alarms again once exact timing is allowed', async () => {
    const scheduler = new FakeScheduler();
    const wanted = [request('prayer:fajr:2026-03-10', 0)];
    await reconcile(scheduler, wanted, { exact: false });
    expect((await reconcile(scheduler, wanted, { exact: true })).scheduled).toEqual([
      wanted[0]?.id,
    ]);
  });
});

describe('requestFor', () => {
  const t: Translate = (key, options) => (options ? `${key} ${JSON.stringify(options)}` : key);
  const fajr = at(MARCH_10, 5, 0, RIYADH);

  function prayer(name: PrayerName, offsetMinutes: number) {
    return {
      id: `prayer:${name}:2026-03-10`,
      kind: 'prayer' as const,
      prayer: name,
      offsetMinutes,
      prayerTime: fajr,
      fireAt: new Date(fajr.getTime() + offsetMinutes * 60_000),
    };
  }

  it('names the prayer and says whether the alert is before, at or after it', () => {
    const at0 = requestFor(prayer('fajr', 0), t, 'en', RIYADH, false);
    expect(at0).toMatchObject({ title: 'prayers.fajr', channelId: CHANNELS.prayers });
    expect(at0.body).toMatch(/^notifications\.atTime /);
    expect(at0.body).toContain('5:00');
    expect(requestFor(prayer('fajr', -10), t, 'en', RIYADH, false).body).toMatch(
      /^notifications\.before .*"duration":"[^"]+"/,
    );
    expect(requestFor(prayer('fajr', 75), t, 'en', RIYADH, false).body).toMatch(
      /^notifications\.after /,
    );
    expect(requestFor(prayer('sunrise', 0), t, 'en', RIYADH, false).body).toMatch(
      /^notifications\.sunrise /,
    );
  });

  it('writes the prayer time on the 24-hour clock when the phone uses it', () => {
    const body = (hour24: boolean) => requestFor(prayer('fajr', 0), t, 'en', RIYADH, hour24).body;
    expect(body(true)).toContain('05:00');
    expect(body(false)).toContain('5:00 AM');
  });

  it('uses the reminder channel and text for reminders', () => {
    const r = requestFor(
      { id: 'reminder:morning:2026-03-10', kind: 'reminder', reminder: 'morning', fireAt: fajr },
      t,
      'ar',
      RIYADH,
      false,
    );
    expect(r).toEqual({
      id: 'reminder:morning:2026-03-10',
      fireAt: fajr,
      title: 'notifications.reminders.morning',
      body: 'notifications.reminderBody',
      channelId: CHANNELS.reminders,
    });
  });
});
