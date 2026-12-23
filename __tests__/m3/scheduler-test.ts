import * as Notifications from 'expo-notifications';

import { CHANNELS } from '@/features/notifications/domain/content';
import { expoScheduler } from '@/features/notifications/platform';

jest.mock('expo-notifications', () => ({
  AndroidImportance: {},
  AndroidNotificationVisibility: {},
  SchedulableTriggerInputTypes: { DATE: 'date' },
  scheduleNotificationAsync: jest.fn(async () => 'id'),
}));

describe('expoScheduler', () => {
  it.each([
    [CHANNELS.prayers, 'alarmClock'],
    [CHANNELS.reminders, 'bestEffort'],
  ])('schedules the %s channel with %s delivery', async (channelId, delivery) => {
    const fireAt = new Date('2026-03-10T10:00:00Z');
    const color = '#0F5B45';
    await expoScheduler.schedule(
      { id: 'x', fireAt, title: 't', body: 'b', channelId, color },
      'sig',
    );
    expect(Notifications.scheduleNotificationAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        content: expect.objectContaining({ color }),
        trigger: { type: 'date', date: fireAt, channelId, delivery },
      }),
    );
  });
});
