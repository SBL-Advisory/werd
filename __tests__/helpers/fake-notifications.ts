// The parts of expo-notifications that differ between Android and iPhone, for
// the two platform tests. Babel fixes `Platform.OS` as it compiles, so each
// platform has its own test file, run by its own Jest project.
import {
  AndroidImportance,
  AndroidNotificationVisibility,
} from 'expo-notifications/build/NotificationChannelManager.types';

export const setNotificationChannelAsync = jest.fn(async (..._: unknown[]) => null);
export const getExactAlarmPermissionsAsync = jest.fn(async () => ({ granted: false }));
export const requestExactAlarmPermissionsAsync = jest.fn(async () => ({ granted: false }));
export const scheduleNotificationAsync = jest.fn(async (_: { content: object }) => 'id');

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
