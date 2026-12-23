import * as BackgroundTask from 'expo-background-task';
import { openDatabaseAsync } from 'expo-sqlite';
import * as TaskManager from 'expo-task-manager';

import { currentVersion, LATEST_VERSION } from '@/db/migrations';
import { loadAppSettings, loadCalculation, loadLocation } from '@/db/settings-repository';
import { defaultCalculation, deviceRegion } from '@/features/prayer/domain/default-calculation';

import { syncWidgets } from '@/features/widgets/sync';

import { syncNotifications } from './sync';

export const TOP_UP_TASK = 'werd-notification-top-up';

/** Inexact: Android's WorkManager picks the moment, at most this often. */
const TOP_UP_INTERVAL_MINUTES = 12 * 60;

/**
 * Keeps a week of notifications scheduled for someone who does not open the
 * app for days. Android may run the app without its screens for this, so the
 * task is defined when the bundle loads (see index.ts) and reads the settings
 * straight from the database.
 */
TaskManager.defineTask(TOP_UP_TASK, async () => {
  try {
    const db = await openDatabaseAsync('werd.db');
    try {
      // Migrating is left to the app itself, which may start alongside this
      // task on the same connection. After an update, wait for it to run once.
      if ((await currentVersion(db)) < LATEST_VERSION) {
        return BackgroundTask.BackgroundTaskResult.Success;
      }
      const [settings, location, saved] = await Promise.all([
        loadAppSettings(db),
        loadLocation(db),
        loadCalculation(db),
      ]);
      if (!settings.onboarded) return BackgroundTask.BackgroundTaskResult.Success;
      const calculation = saved ?? defaultCalculation(location?.countryCode ?? deviceRegion());
      // Each runs even if the other fails: for people who rarely open the app
      // this task is what keeps both the alarms and the widgets current.
      const results = await Promise.allSettled([
        syncNotifications({
          location,
          calculation,
          preferences: settings.notifications,
          language: settings.language,
          color: settings.color,
        }),
        // The widgets hold a week of times; topping them up here keeps them right.
        syncWidgets({
          location,
          calculation,
          hijriAdjustment: settings.hijriAdjustment,
          language: settings.language,
          theme: settings.theme,
          widgetDate: settings.widgetDate,
          widgetSunrise: settings.widgetSunrise,
          color: settings.color,
          widgetTransparency: settings.widgetTransparency,
        }),
      ]);
      const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (failed) throw failed.reason;
    } finally {
      await db.closeAsync();
    }
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (error) {
    console.warn('Notification top-up failed', error);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerTopUp(): Promise<void> {
  if (await TaskManager.isTaskRegisteredAsync(TOP_UP_TASK)) return;
  await BackgroundTask.registerTaskAsync(TOP_UP_TASK, {
    minimumInterval: TOP_UP_INTERVAL_MINUTES,
  });
}
