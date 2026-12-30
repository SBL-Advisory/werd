import { LocaleProvider, Stack, useSegments, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type PropsWithChildren } from 'react';
import { I18nextProvider } from 'react-i18next';
import { I18nManager } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { StartupError } from '@/components/startup-error';
import { migrateOnce } from '@/db/migrations';
import { attachAzkarDatabase } from '@/features/azkar/azkar-store';
import { useAzkarDay } from '@/features/azkar/use-azkar';
import { loadAppSettings, loadCalculation, loadLocation } from '@/db/settings-repository';
import { usePhoneZoneMemory } from '@/features/location/use-phone-zone';
import { setForegroundHandler } from '@/features/notifications/platform';
import { useNotificationRoute } from '@/features/notifications/use-notification-route';
import { useNotificationSync } from '@/features/notifications/use-notification-sync';
import { useAzkarWidgetSync, useWidgetSync } from '@/features/widgets/use-widget-sync';
import { useNow } from '@/hooks/use-now';
import { applyDirection } from '@/i18n/direction';
import { i18n, initI18n } from '@/i18n';
import { attachDatabase, useSettings } from '@/state/settings-store';
import { ThemeProvider, useTheme } from '@/theme/theme-provider';
import { fonts } from '@/theme/typography';

/**
 * Screens opened from outside (a widget, a notification) sit on top of the
 * tabs, so going back lands in the app instead of leaving it.
 */
export const unstable_settings = { anchor: '(tabs)' };

void SplashScreen.preventAutoHideAsync();
setForegroundHandler();

// Defined once: SQLiteProvider reopens the database whenever onInit changes identity.
async function initDatabase(db: SQLiteDatabase) {
  await migrateOnce(db);
}

/**
 * Catches a failed migration (rethrown by SQLiteProvider) and a failed settings
 * load (rethrown by Bootstrap), and any error a screen throws later. Without it
 * the app would crash.
 */
export function ErrorBoundary({ error }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <StartupError error={error} />
    </SafeAreaProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SQLiteProvider databaseName="werd.db" onInit={initDatabase}>
        <Bootstrap>
          <ThemeProvider>
            <Navigator />
          </ThemeProvider>
        </Bootstrap>
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}

/** Loads saved settings, sets the language and direction, then reveals the app. */
function Bootstrap({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const hydrate = useSettings((s) => s.hydrate);
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      attachDatabase(db);
      attachAzkarDatabase(db);
      const [settings, location, calculation] = await Promise.all([
        loadAppSettings(db),
        loadLocation(db),
        loadCalculation(db),
      ]);
      if (cancelled) return;
      hydrate({ settings, location, calculation });
      initI18n(settings.language);
      if (await applyDirection(settings.language)) return; // the app reloads
      if (!cancelled) setReady(true);
    })().catch((error: unknown) => {
      if (!cancelled) setFailure(error instanceof Error ? error : new Error(String(error)));
    });
    return () => {
      cancelled = true;
    };
  }, [db, hydrate]);

  // Thrown during render so the route ErrorBoundary above shows the start-up error screen.
  if (failure) throw failure;
  if (!ready) return null;
  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}

/** Keeps the azkar and their widgets current. A leaf, so its clock re-renders nothing else. */
function AzkarDay() {
  const now = useNow();
  useAzkarDay(now);
  useAzkarWidgetSync(now);
  return null;
}

/** Keeps the phone's own time zone beside the saved place. A leaf, as it reads the clock. */
function PhoneZoneMemory() {
  usePhoneZoneMemory();
  return null;
}

/**
 * Hides the splash once the first screen is in place, so it never gives way to
 * an empty window. Before onboarding is done the tabs draw nothing and only lead
 * on to it, so the splash waits for that. A leaf, as it renders on every move.
 */
function SplashGate() {
  const onboarded = useSettings((s) => s.onboarded);
  const inTabs = useSegments()[0] === '(tabs)';
  const drawn = onboarded || !inTabs;
  useEffect(() => {
    if (drawn) SplashScreen.hide();
  }, [drawn]);
  return null;
}

function Navigator() {
  const { colors, scheme } = useTheme();
  useNotificationSync();
  useWidgetSync();
  useNotificationRoute();
  return (
    <LocaleProvider direction={I18nManager.isRTL ? 'rtl' : 'ltr'}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.ink,
          headerTitleStyle: { fontFamily: fonts.ui },
          headerShadowVisible: false,
        }}
      >
        {/* These show no header, but an iPhone names the back button of the next screen after them. */}
        <Stack.Screen name="(tabs)" options={{ title: i18n.t('app.name') }} />
        <Stack.Screen name="onboarding" options={{ title: i18n.t('app.name') }} />
        {/* Singular, so that a second tap on what opens a screen does not open it twice. */}
        <Stack.Screen
          name="prayer-settings"
          dangerouslySingular
          options={{ headerShown: true, title: i18n.t('prayerSettings.title') }}
        />
        <Stack.Screen
          name="notification-settings"
          dangerouslySingular
          options={{ headerShown: true, title: i18n.t('notifications.title') }}
        />
        <Stack.Screen
          name="notification-sound"
          dangerouslySingular
          options={{ headerShown: true, title: i18n.t('notifications.prayerSound') }}
        />
        <Stack.Screen
          name="widget-settings"
          dangerouslySingular
          options={{ headerShown: true, title: i18n.t('widgets.title') }}
        />
        <Stack.Screen name="azkar/[list]" dangerouslySingular options={{ headerShown: true }} />
        <Stack.Screen
          name="library"
          dangerouslySingular
          options={{ headerShown: true, title: i18n.t('azkar.library') }}
        />
        <Stack.Screen name="library/[node]" dangerouslySingular options={{ headerShown: true }} />
        <Stack.Screen
          name="my-werd"
          dangerouslySingular
          options={{ headerShown: true, title: i18n.t('azkar.lists.my-werd') }}
        />
        <Stack.Screen
          name="calendar"
          dangerouslySingular
          options={{ headerShown: true, title: i18n.t('calendar.title') }}
        />
        <Stack.Screen
          name="about"
          dangerouslySingular
          options={{ headerShown: true, title: i18n.t('about.title') }}
        />
        <Stack.Screen
          name="licenses"
          dangerouslySingular
          options={{ headerShown: true, title: i18n.t('about.licenses.title') }}
        />
        <Stack.Screen
          name="location-search"
          dangerouslySingular
          options={{ headerShown: true, title: i18n.t('location.chooseCity') }}
        />
      </Stack>
      <AzkarDay />
      <PhoneZoneMemory />
      <SplashGate />
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
    </LocaleProvider>
  );
}
