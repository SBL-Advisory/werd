import { Linking, Platform } from 'react-native';

import {
  dismissOldAlerts,
  ensureChannels,
  exactTimingAllowed,
  expoScheduler,
  HAS_TIMING_CONTROLS,
  MAX_SCHEDULED,
  openBatterySettings,
  requestExactTiming,
  sendTestNotification,
} from '@/features/notifications/platform';

import * as fake from '../helpers/fake-notifications';

jest.mock('expo-notifications', () => jest.requireActual('../helpers/fake-notifications'));
jest.mock('../../modules/werd-sounds', () => ({ WerdSounds: null }));

const t = (key: string) => key;

beforeEach(() => jest.clearAllMocks());

describe('notifications on Android', () => {
  it('are what this test runs as', () => {
    expect(Platform.OS).toBe('android');
    expect(HAS_TIMING_CONTROLS).toBe(true);
    // 30 days of nine alerts fit, and Android's 500 alarms leave room for the widgets.
    expect(MAX_SCHEDULED).toBe(300);
  });

  it('have a prayer channel that pops up on screen and a quieter reminder channel', async () => {
    await ensureChannels(t);
    // For expo-notifications, importance 6 is high and 5 the default; visibility 1 is public.
    expect(fake.setNotificationChannelAsync.mock.calls).toEqual([
      [
        'prayers',
        { name: 'notifications.channels.prayers', importance: 6, lockscreenVisibility: 1 },
      ],
      [
        'reminders',
        { name: 'notifications.channels.reminders', importance: 5, lockscreenVisibility: 1 },
      ],
    ]);
  });

  it.each([true, false])('say whether exact alarms are allowed: %s', async (granted) => {
    fake.getExactAlarmPermissionsAsync.mockResolvedValueOnce({ granted });
    fake.requestExactAlarmPermissionsAsync.mockResolvedValueOnce({ granted });
    expect(await exactTimingAllowed()).toBe(granted);
    expect(await requestExactTiming()).toBe(granted);
  });

  it('leave the sound to the channel', async () => {
    await expoScheduler.schedule(fake.REQUEST, 'sig');
    expect(fake.lastContent()).toEqual(expect.not.objectContaining({ sound: expect.anything() }));
    await sendTestNotification(t, '#0F5B45');
    expect(fake.lastContent()).toEqual(expect.not.objectContaining({ sound: expect.anything() }));
    expect(fake.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  });

  it('have no interruption level, which is for iPhone', async () => {
    await expoScheduler.schedule(fake.REQUEST, 'sig');
    expect(fake.lastContent()).not.toHaveProperty('interruptionLevel');
  });

  it('clear only alerts of Werd that were shown more than a day ago', async () => {
    const now = new Date('2026-03-10T10:00:00Z');
    const shown = (identifier: string, hoursAgo: number) => ({
      date: now.getTime() - hoursAgo * 60 * 60_000,
      request: { identifier },
    });
    fake.getPresentedNotificationsAsync.mockResolvedValueOnce([
      shown('prayer:isha:2026-03-08', 25),
      shown('reminder:sleep:2026-03-08', 24.1),
      // Named after the day before, but shown after midnight.
      shown('prayer:isha:2026-03-09', 9),
      shown('prayer:dhuhr:2026-03-09', 24),
      shown('test', 48),
      shown('expo-notifications://foreign_notifications?tag=prayer:&id=0', 48),
    ]);
    await dismissOldAlerts(now);
    expect(fake.dismissNotificationAsync.mock.calls).toEqual([
      ['prayer:isha:2026-03-08'],
      ['reminder:sleep:2026-03-08'],
    ]);
  });

  it("open the system's battery optimization list", async () => {
    const sendIntent = jest.spyOn(Linking, 'sendIntent').mockResolvedValue(undefined);
    await openBatterySettings();
    expect(sendIntent).toHaveBeenCalledWith(
      'android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS',
    );
  });
});
