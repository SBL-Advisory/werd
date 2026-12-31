import * as Notifications from 'expo-notifications';

import { CHANNELS } from '@/features/notifications/domain/content';
import { channelOf, DEFAULT_SOUND, type AlertSound } from '@/features/notifications/domain/sounds';
import {
  canPlay,
  ensureSounds,
  expoScheduler,
  missingSounds,
  removeUnusedSounds,
  sendTestNotification,
} from '@/features/notifications/platform';

const SILENT: AlertSound = { kind: 'silent' };
const CHIME: AlertSound = { kind: 'phone', uri: 'content://chime', name: 'Chime' };
const AZAN: AlertSound = { kind: 'file', uri: 'content://azan', name: 'Azan' };

/** The sounds that exist on the fake phone. */
const mockOnPhone = new Set<string>();
const mockSetChannel = jest.fn(
  async (_id: string, _name: string, sound: string | null) =>
    sound === null || mockOnPhone.has(sound),
);
jest.mock('../../modules/werd-sounds', () => ({
  WerdSounds: {
    canChoose: true,
    canUseFiles: true,
    setChannel: (id: string, name: string, sound: string | null) => mockSetChannel(id, name, sound),
    soundExists: async (uri: string) => mockOnPhone.has(uri),
  },
}));

jest.mock('expo-notifications', () => ({
  AndroidImportance: {},
  AndroidNotificationVisibility: {},
  SchedulableTriggerInputTypes: { DATE: 'date' },
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  setNotificationChannelAsync: jest.fn(async () => null),
  getNotificationChannelsAsync: jest.fn(async () => []),
  deleteNotificationChannelAsync: jest.fn(async () => undefined),
}));

const t = (key: string, options?: Record<string, string>) =>
  options ? `${key} ${Object.values(options).join()}` : key;

beforeEach(() => {
  mockOnPhone.clear();
  mockSetChannel.mockClear();
});

describe('expoScheduler', () => {
  it.each([
    [CHANNELS.prayers, 'alarmClock'],
    // Chosen sounds keep the exact timing of prayer alerts.
    [channelOf(SILENT), 'alarmClock'],
    [channelOf(CHIME), 'alarmClock'],
    [channelOf(AZAN), 'alarmClock'],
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

describe('ensureSounds', () => {
  it('makes a channel for each sound, named after it', async () => {
    mockOnPhone.add('content://chime').add('content://azan');
    const playable = await ensureSounds(t, [CHIME, AZAN, SILENT]);
    const named = 'notifications.channels.prayersWithSound';
    expect(mockSetChannel.mock.calls).toEqual([
      [channelOf(CHIME), `${named} Chime`, 'content://chime'],
      [channelOf(AZAN), `${named} Azan`, 'content://azan'],
      [channelOf(SILENT), `${named} notifications.sounds.silent`, null],
    ]);
    for (const sound of [CHIME, AZAN, SILENT, DEFAULT_SOUND]) expect(playable(sound)).toBe(sound);
  });

  it("gives the phone's default for a sound that is gone", async () => {
    mockOnPhone.add('content://chime');
    const playable = await ensureSounds(t, [CHIME, AZAN]);
    expect(playable(AZAN)).toEqual(DEFAULT_SOUND);
    expect(playable(CHIME)).toBe(CHIME);
    expect(await canPlay(t, AZAN)).toBe(false);
    expect(await canPlay(t, CHIME)).toBe(true);
    expect(await missingSounds([CHIME, AZAN, SILENT])).toEqual(new Set(['content://azan']));
  });
});

describe('sendTestNotification', () => {
  it.each([
    ["the phone's default", DEFAULT_SOUND, CHANNELS.prayers],
    ['a chosen sound', CHIME, channelOf(CHIME)],
    ['silence', SILENT, channelOf(SILENT)],
    ['a sound that is gone, as the default', AZAN, CHANNELS.prayers],
  ])('uses the channel of a prayer alert with %s', async (_, sound, channelId) => {
    mockOnPhone.add('content://chime');
    await sendTestNotification(t, '#0F5B45', sound);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ trigger: { channelId } }),
    );
  });
});

describe('removeUnusedSounds', () => {
  it('deletes only the prayer channels of sounds no longer chosen', async () => {
    const ids = ['prayers', 'reminders', 'azan-x', channelOf(CHIME), channelOf(AZAN), 'other'];
    jest
      .mocked(Notifications.getNotificationChannelsAsync)
      .mockResolvedValue(ids.map((id) => ({ id }) as Notifications.NotificationChannel));
    await removeUnusedSounds([AZAN]);
    expect(jest.mocked(Notifications.deleteNotificationChannelAsync).mock.calls).toEqual([
      [channelOf(CHIME)],
    ]);
  });
});
