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

describe('notifications on iPhone', () => {
  it('are what this test runs as', () => {
    expect(Platform.OS).toBe('ios');
    expect(HAS_TIMING_CONTROLS).toBe(false);
    // The system keeps no more than this.
    expect(MAX_SCHEDULED).toBe(64);
  });

  it('need no channels, exact alarm setting or battery list', async () => {
    const sendIntent = jest.spyOn(Linking, 'sendIntent').mockResolvedValue(undefined);
    await ensureChannels(t);
    await openBatterySettings();
    expect(await exactTimingAllowed()).toBe(true);
    expect(await requestExactTiming()).toBe(true);
    expect(fake.setNotificationChannelAsync).not.toHaveBeenCalled();
    expect(fake.getExactAlarmPermissionsAsync).not.toHaveBeenCalled();
    expect(fake.requestExactAlarmPermissionsAsync).not.toHaveBeenCalled();
    expect(sendIntent).not.toHaveBeenCalled();
  });

  it.each([
    ['prayers', 'timeSensitive'],
    ['reminders', undefined],
  ])('get through a Focus only as prayer alerts: %s', async (channelId, level) => {
    await expoScheduler.schedule({ ...fake.REQUEST, channelId }, 'sig');
    expect((fake.lastContent() as { interruptionLevel?: string }).interruptionLevel).toBe(level);
  });

  it('are not cleared, as the system sets no limit on them', async () => {
    await dismissOldAlerts(new Date());
    expect(fake.getPresentedNotificationsAsync).not.toHaveBeenCalled();
  });

  it('ask for their sound themselves', async () => {
    await expoScheduler.schedule(fake.REQUEST, 'sig');
    expect(fake.lastContent()).toMatchObject({ sound: 'default' });
    await sendTestNotification(t, '#0F5B45');
    expect(fake.lastContent()).toMatchObject({ sound: 'default' });
  });
});
