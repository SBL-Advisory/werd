import { formatTime } from '@/features/prayer/domain/format';
import { durationWords } from '@/i18n/numbers';
import type { Language } from '@/state/settings-types';
import { appPalette } from '@/theme/palettes';

import type { PlannedNotification } from './plan';
import type { NotificationRequest } from './reconcile';

export const CHANNELS = { prayers: 'prayers', reminders: 'reminders' } as const;

export type Translate = (key: string, options?: Record<string, string>) => string;

/**
 * The tint of the small icon, on Android. The shade adapts it to its own light or
 * dark ground, so it is the light accent in both modes.
 */
export function notificationColor(color: unknown): string {
  return appPalette(color).light.accent;
}

function duration(minutes: number, language: Language): string {
  return durationWords(Math.floor(minutes / 60), minutes % 60, language);
}

/** The title, text and channel a planned notification is shown with. */
export function requestFor(
  n: PlannedNotification,
  t: Translate,
  language: Language,
  timeZone: string,
): Omit<NotificationRequest, 'color'> {
  if (n.kind === 'reminder') {
    return {
      id: n.id,
      fireAt: n.fireAt,
      title: t(`notifications.reminders.${n.reminder}`),
      body: t('notifications.reminderBody'),
      channelId: CHANNELS.reminders,
    };
  }
  const prayer = t(`prayers.${n.prayer}`);
  const time = formatTime(n.prayerTime, timeZone, language);
  const minutes = Math.abs(n.offsetMinutes);
  let body: string;
  if (n.offsetMinutes < 0) {
    body = t('notifications.before', { prayer, time, duration: duration(minutes, language) });
  } else if (n.offsetMinutes > 0) {
    body = t('notifications.after', { prayer, time, duration: duration(minutes, language) });
  } else {
    body = t(n.prayer === 'sunrise' ? 'notifications.sunrise' : 'notifications.atTime', {
      prayer,
      time,
    });
  }
  return { id: n.id, fireAt: n.fireAt, title: prayer, body, channelId: CHANNELS.prayers };
}

/**
 * Where a tap on a notification leads, read from its identifier so that
 * alarms already scheduled need no new data. Reminders open their azkar list;
 * prayer alerts open the prayer times.
 */
export function routeForNotification(id: string): string | null {
  const [kind, key] = id.split(':');
  if (kind === 'prayer') return '/prayer';
  if (kind !== 'reminder') return null;
  if (key === 'morning' || key === 'evening') return '/azkar/morning-evening';
  if (key === 'sleep') return '/azkar/sleep';
  return null;
}
