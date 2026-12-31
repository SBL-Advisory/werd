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

describe('notifications on iPhone', () => {
  it('are what this test runs as', () => {
    expect(Platform.OS).toBe('ios');
    expect(HAS_TIMING_CONTROLS).toBe(false);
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

  it('ask for their sound themselves', async () => {
    await expoScheduler.schedule(fake.REQUEST, 'sig');
    expect(fake.lastContent()).toMatchObject({ sound: 'default' });
    await sendTestNotification(t, '#0F5B45');
    expect(fake.lastContent()).toMatchObject({ sound: 'default' });
  });
});
