/**
 * @jest-environment node
 */
import { changePreferences } from '@/features/notifications/change-preferences';
import {
  DEFAULT_NOTIFICATIONS,
  type NotificationPreferences,
} from '@/features/notifications/domain/preferences';
import { DEFAULT_SOUND, type AlertSound } from '@/features/notifications/domain/sounds';

const mockState = {
  notifications: null as unknown as NotificationPreferences,
  setSetting: jest.fn(async (_: string, value: NotificationPreferences) => {
    mockState.notifications = value;
  }),
};
const mockDelete = jest.fn(async (_: string) => undefined);

jest.mock('@/state/settings-store', () => ({ useSettings: { getState: () => mockState } }));
jest.mock('../../modules/werd-sounds', () => ({
  WerdSounds: { deleteSoundFile: (uri: string) => mockDelete(uri) },
}));

const file = (id: number): AlertSound => ({ kind: 'file', uri: `content://${id}`, name: 'Azan' });
const choose = (sound: AlertSound) => (p: NotificationPreferences) => ({
  ...p,
  prayerSound: sound,
});

beforeEach(() => {
  mockState.notifications = DEFAULT_NOTIFICATIONS;
  mockDelete.mockClear();
});

describe('changePreferences', () => {
  it('applies quick changes one after another to the latest saved value', async () => {
    const later = (p: NotificationPreferences) => ({
      ...p,
      prayers: {
        ...p.prayers,
        fajr: { ...p.prayers.fajr, offsetMinutes: p.prayers.fajr.offsetMinutes + 5 },
      },
    });
    await Promise.all([changePreferences(later), changePreferences(later)]);
    expect(mockState.notifications.prayers.fajr.offsetMinutes).toBe(10);
  });

  it('goes on after a change that throws', async () => {
    const broken = changePreferences(() => {
      throw new Error('broken');
    });
    await expect(broken).rejects.toThrow('broken');
    expect(await changePreferences(choose(DEFAULT_SOUND))).toBe(true);
  });

  it('deletes the copy of a file once another sound is saved in its place', async () => {
    await changePreferences(choose(file(1)));
    expect(mockDelete).not.toHaveBeenCalled();
    await changePreferences(choose(file(2)));
    expect(mockDelete.mock.calls).toEqual([['content://1']]);
    await changePreferences(choose(DEFAULT_SOUND));
    expect(mockDelete.mock.calls).toEqual([['content://1'], ['content://2']]);
  });

  it('keeps the old file and deletes the new copy when saving fails', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await changePreferences(choose(file(1)));
    mockState.setSetting.mockRejectedValueOnce(new Error('disk full'));
    expect(await changePreferences(choose(file(2)))).toBe(false);
    expect(mockDelete.mock.calls).toEqual([['content://2']]);
    expect(mockState.notifications.prayerSound).toEqual(file(1));
    // The next change is still saved.
    expect(await changePreferences(choose(DEFAULT_SOUND))).toBe(true);
    error.mockRestore();
  });
});
