// The parts of expo-notifications that differ between Android and iPhone, for
// the two platform tests, and those the whole app needs. Babel fixes
// `Platform.OS` as it compiles, so each platform has its own test file, run by
// its own Jest project.
import type { NotificationResponse } from 'expo-notifications';
import {
  AndroidImportance,
  AndroidNotificationVisibility,
} from 'expo-notifications/build/NotificationChannelManager.types';
import { useEffect, useState } from 'react';

export const setNotificationChannelAsync = jest.fn(async (..._: unknown[]) => null);
export const getNotificationChannelsAsync = jest.fn(async () => []);
export const getExactAlarmPermissionsAsync = jest.fn(async () => ({ granted: false }));
export const requestExactAlarmPermissionsAsync = jest.fn(async () => ({ granted: false }));
export const scheduleNotificationAsync = jest.fn(async (_: { content: object }) => 'id');

export const getPresentedNotificationsAsync = jest.fn(
  async (): Promise<{ date: number; request: { identifier: string } }[]> => [],
);
export const dismissNotificationAsync = jest.fn(async (_: string) => undefined);

/** The content of the last notification handed to the system. */
export const lastContent = () => scheduleNotificationAsync.mock.lastCall?.[0].content;

// The real numbers, as the native side gets them.
export { AndroidImportance, AndroidNotificationVisibility };
export const SchedulableTriggerInputTypes = { DATE: 'date' };

export const REQUEST = {
  id: 'x',
  fireAt: new Date('2026-03-10T10:00:00Z'),
  title: 't',
  body: 'b',
  channelId: 'prayers',
  color: '#0F5B45',
};

export const DEFAULT_ACTION_IDENTIFIER = 'default';

let lastResponse: NotificationResponse | null = null;
let onResponse: (response: NotificationResponse | null) => void = () => {};

function respond(response: NotificationResponse | null) {
  lastResponse = response;
  onResponse(response);
}

/** Taps a notification, with the app under test open or not yet. */
export const tapNotification = (identifier: string) =>
  respond({
    actionIdentifier: DEFAULT_ACTION_IDENTIFIER,
    notification: { request: { identifier } },
  } as NotificationResponse);
export const clearLastNotificationResponse = () => respond(null);
export function useLastNotificationResponse(): NotificationResponse | null {
  const [response, setResponse] = useState(lastResponse);
  useEffect(() => {
    onResponse = setResponse;
  }, []);
  return response;
}
