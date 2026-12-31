/**
 * An Android phone for tests of whole screens: what the user allows, the
 * notification categories, the sound files and the planned alerts. Stands in
 * for expo-notifications and Werd's own sound module, with everything between
 * them and the screen left real.
 */
import {
  AndroidImportance,
  AndroidNotificationVisibility,
} from 'expo-notifications/build/NotificationChannelManager.types';

import type { PickResult } from '../../modules/werd-sounds';

type Shown = { identifier: string; trigger: { channelId: string; date?: Date } };

const start = () => ({
  permission: { granted: true, canAskAgain: true },
  /** What the prompt leads to. */
  answer: { granted: true, canAskAgain: true },
  exact: true,
  channels: new Map<string, AndroidImportance>(),
  /** Categories whose sound the user set to none, their importance left as it was. */
  muted: new Set<string>(),
  /** Rows of the media store, as in the address of either volume name. */
  files: new Set<string>(),
  scheduled: new Map<string, Shown>(),
  shown: [] as Shown[],
});

export let phone = start();
export const newPhone = () => {
  phone = start();
  // Whatever the test before made them do ends here.
  for (const [call, original] of originals) call.mockReset().mockImplementation(original);
};

const row = (uri: string) => /\d+/.exec(uri.replace(/\?.*$/, ''))![0];

export const calls = {
  permission: jest.fn(async () => phone.permission),
  exact: jest.fn(async () => ({ granted: phone.exact })),
  channels: jest.fn(async () =>
    [...phone.channels].map(([id, importance]) => ({
      id,
      importance,
      sound: phone.muted.has(id) || id === 'prayers-silent' ? null : 'default',
    })),
  ),
  scheduled: jest.fn(async () => [...phone.scheduled.values()].map((s) => ({ content: {}, ...s }))),
  pickPhoneSound: jest.fn(async (_title: string, _marked: string | null): Promise<PickResult> => ({
    kind: 'cancelled',
  })),
  pickSoundFile: jest.fn(async (): Promise<string | null> => null),
  copySoundFile: jest.fn(async (_source: string): Promise<PickResult> => ({ kind: 'notAudio' })),
  deleteSoundFile: jest.fn(async (uri: string) => void phone.files.delete(row(uri))),
};

const originals = Object.values(calls).map(
  (call) => [call as jest.Mock, call.getMockImplementation()] as const,
);

/** A channel that exists keeps the importance the user gave it. */
const makeChannel = (id: string, importance: AndroidImportance) => {
  if (!phone.channels.has(id)) phone.channels.set(id, importance);
};

export const notificationsMock = {
  AndroidImportance,
  AndroidNotificationVisibility,
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: () => calls.permission(),
  requestPermissionsAsync: async () => (phone.permission = phone.answer),
  getExactAlarmPermissionsAsync: () => calls.exact(),
  requestExactAlarmPermissionsAsync: () => calls.exact(),
  getNotificationChannelsAsync: () => calls.channels(),
  setNotificationChannelAsync: async (id: string, o: { importance: AndroidImportance }) =>
    makeChannel(id, o.importance),
  deleteNotificationChannelAsync: async (id: string) => void phone.channels.delete(id),
  getAllScheduledNotificationsAsync: () => calls.scheduled(),
  cancelScheduledNotificationAsync: async (id: string) => void phone.scheduled.delete(id),
  getPresentedNotificationsAsync: async () => [],
  scheduleNotificationAsync: async (request: Shown) => {
    if (request.trigger.date) phone.scheduled.set(request.identifier, request);
    else phone.shown.push(request);
  },
};

export const soundsMock = {
  WerdSounds: {
    canChoose: true,
    canUseFiles: true,
    pickPhoneSound: (title: string, marked: string | null) => calls.pickPhoneSound(title, marked),
    pickSoundFile: () => calls.pickSoundFile(),
    copySoundFile: (source: string) => calls.copySoundFile(source),
    setChannel: async (id: string, _name: string, uri: string | null) => {
      if (uri !== null && !phone.files.has(row(uri))) return false;
      makeChannel(id, AndroidImportance.HIGH);
      return true;
    },
    soundExists: async (uri: string) => phone.files.has(row(uri)),
    deleteSoundFile: (uri: string) => calls.deleteSoundFile(uri),
  },
};
