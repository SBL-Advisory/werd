import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';

import { routeForNotification } from './domain/content';

/**
 * Opens the screen a tapped notification belongs to, once per tap. Screens left
 * open are closed first: on top of them, each tap would add another set of tabs
 * and another reader.
 */
export function useNotificationRoute(): void {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const route = routeForNotification(response.notification.request.identifier);
    // Cleared first, so the same tap does not open the screen again on the next launch.
    Notifications.clearLastNotificationResponse();
    if (!route) return;
    // Back to the tabs, or from the last step of onboarding on to them.
    router.dismissTo('/');
    router.navigate(route as Href);
  }, [response]);
}
