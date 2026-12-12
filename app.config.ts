import type { ExpoConfig } from 'expo/config';

export const APP_ID = 'com.sbladvisory.werd';

/**
 * Permissions removed from the merged Android manifest in production builds.
 * Werd works fully offline, so a production build ships without network access.
 * Development builds keep it because Metro and the dev client need it.
 */
export const PRODUCTION_BLOCKED_PERMISSIONS = ['android.permission.INTERNET'];

const FONTS = 'node_modules/@expo-google-fonts';

// Fonts are embedded at build time. On Android the family names below are the
// names used in styles (see src/theme/typography.ts).
const fontPlugin: [string, Record<string, unknown>] = [
  'expo-font',
  {
    android: {
      fonts: [
        {
          fontFamily: 'Amiri',
          fontDefinitions: [
            { path: `${FONTS}/amiri/400Regular/Amiri_400Regular.ttf`, weight: 400 },
            { path: `${FONTS}/amiri/700Bold/Amiri_700Bold.ttf`, weight: 700 },
          ],
        },
        {
          fontFamily: 'NotoKufiArabic',
          fontDefinitions: [
            {
              path: `${FONTS}/noto-kufi-arabic/400Regular/NotoKufiArabic_400Regular.ttf`,
              weight: 400,
            },
            {
              path: `${FONTS}/noto-kufi-arabic/500Medium/NotoKufiArabic_500Medium.ttf`,
              weight: 500,
            },
            { path: `${FONTS}/noto-kufi-arabic/700Bold/NotoKufiArabic_700Bold.ttf`, weight: 700 },
          ],
        },
      ],
    },
    ios: {
      fonts: [
        `${FONTS}/amiri/400Regular/Amiri_400Regular.ttf`,
        `${FONTS}/amiri/700Bold/Amiri_700Bold.ttf`,
        `${FONTS}/noto-kufi-arabic/400Regular/NotoKufiArabic_400Regular.ttf`,
        `${FONTS}/noto-kufi-arabic/500Medium/NotoKufiArabic_500Medium.ttf`,
        `${FONTS}/noto-kufi-arabic/700Bold/NotoKufiArabic_700Bold.ttf`,
      ],
    },
  },
];

export function buildAppConfig(buildProfile: string | undefined): ExpoConfig {
  const isProduction = buildProfile === 'production';

  return {
    name: 'Werd',
    slug: 'werd',
    scheme: 'werd',
    version: '0.1.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'automatic',
    ios: {
      bundleIdentifier: APP_ID,
      supportsTablet: true,
    },
    android: {
      package: APP_ID,
      adaptiveIcon: {
        backgroundColor: '#0F5B45',
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
      // Prayer alerts ask for exact alarms and fall back to inexact ones when
      // the user declines. USE_EXACT_ALARM is not declared: Play reserves it
      // for alarm-clock and calendar apps.
      permissions: ['android.permission.SCHEDULE_EXACT_ALARM'],
      blockedPermissions: isProduction ? PRODUCTION_BLOCKED_PERMISSIONS : [],
    },
    web: {
      favicon: './assets/favicon.png',
    },
    plugins: [
      'expo-router',
      'expo-status-bar',
      'expo-sqlite',
      fontPlugin,
      ['expo-localization', { supportsRTL: true, supportedLocales: ['ar', 'en'] }],
      [
        'expo-splash-screen',
        {
          image: './assets/splash-icon.png',
          imageWidth: 120,
          backgroundColor: '#F2F5F1',
          dark: { image: './assets/splash-icon-dark.png', backgroundColor: '#0A1C16' },
        },
      ],
      [
        'expo-location',
        {
          locationWhenInUsePermission:
            'Werd uses your location only to calculate prayer times and the Qibla direction.',
        },
      ],
      ['expo-notifications', { icon: './assets/notification-icon.png', color: '#0F5B45' }],
      'expo-background-task',
    ],
    experiments: {
      typedRoutes: true,
    },
  };
}

// EAS sets EAS_BUILD_PROFILE during cloud builds. Set it yourself for a local
// production build, for example: EAS_BUILD_PROFILE=production npx expo prebuild
export default (): ExpoConfig => buildAppConfig(process.env.EAS_BUILD_PROFILE);
