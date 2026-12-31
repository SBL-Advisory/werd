/**
 * @jest-environment node
 */
import { changePreferences } from '@/features/notifications/change-preferences';
import {
  DEFAULT_NOTIFICATIONS,
  type NotificationPreferences,
} from '@/features/notifications/domain/preferences';
import { DEFAULT_SOUND, type AlertSound } from '@/features/notifications/domain/sounds';
import { deleteDroppedFiles } from '@/features/notifications/sound-files';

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
/** A sync has moved every alert to the sounds chosen now. */
const synced = () => deleteDroppedFiles(mockState.notifications);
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

  it('deletes the copy of a file once another sound is saved and the alerts have it', async () => {
    await changePreferences(choose(file(1)));
    await synced();
    expect(mockDelete).not.toHaveBeenCalled();
    await changePreferences(choose(file(2)));
    expect(mockDelete).not.toHaveBeenCalled();
    await synced();
    expect(mockDelete.mock.calls).toEqual([['content://1']]);
    await changePreferences(choose(DEFAULT_SOUND));
    await synced();
    await synced();
    expect(mockDelete.mock.calls).toEqual([['content://1'], ['content://2']]);
  });

  it('keeps a dropped file while a sync or a setting still has it', async () => {
    await changePreferences(choose(file(1)));
    const before = mockState.notifications;
    await changePreferences(choose(DEFAULT_SOUND));
    // A sync that began before the change.
    await deleteDroppedFiles(before);
    expect(mockDelete).not.toHaveBeenCalled();
    // Chosen again meanwhile, as a sound of the phone's list.
    await changePreferences(choose({ kind: 'phone', uri: 'content://1?title=A', name: 'A' }));
    await deleteDroppedFiles(DEFAULT_NOTIFICATIONS);
    await synced();
    expect(mockDelete).not.toHaveBeenCalled();
    await changePreferences(choose(DEFAULT_SOUND));
    await synced();
    expect(mockDelete.mock.calls).toEqual([['content://1']]);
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
