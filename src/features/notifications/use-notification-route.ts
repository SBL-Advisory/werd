import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';

import { routeForNotification } from './domain/content';

/** Opens the screen a tapped notification belongs to, once per tap. */
export function useNotificationRoute(): void {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const route = routeForNotification(response.notification.request.identifier);
    // Cleared first, so the same tap does not open the screen again on the next launch.
    Notifications.clearLastNotificationResponse();
    if (route) router.push(route as Href);
  }, [response]);
}
