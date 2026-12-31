import { Linking, Platform } from 'react-native';

import {
  ensureChannels,
  exactTimingAllowed,
  expoScheduler,
  HAS_TIMING_CONTROLS,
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

  it("open the system's battery optimization list", async () => {
    const sendIntent = jest.spyOn(Linking, 'sendIntent').mockResolvedValue(undefined);
    await openBatterySettings();
    expect(sendIntent).toHaveBeenCalledWith(
      'android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS',
    );
  });
});
