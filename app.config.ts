import type { ExpoConfig } from 'expo/config';

export const APP_ID = 'com.sbladvisory.werd';

/**
 * Permissions removed from the merged Android manifest in production builds.
 * Werd works fully offline, so a production build ships without network access.
 * Development builds keep it because Metro and the dev client need it.
 */
export const PRODUCTION_BLOCKED_PERMISSIONS = ['android.permission.INTERNET'];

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
        backgroundColor: '#F2F5F1',
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
      blockedPermissions: isProduction ? PRODUCTION_BLOCKED_PERMISSIONS : [],
    },
    web: {
      favicon: './assets/favicon.png',
    },
    plugins: ['expo-router', 'expo-status-bar'],
    experiments: {
      typedRoutes: true,
    },
  };
}

// EAS sets EAS_BUILD_PROFILE during cloud builds. Set it yourself for a local
// production build, for example: EAS_BUILD_PROFILE=production npx expo prebuild
export default (): ExpoConfig => buildAppConfig(process.env.EAS_BUILD_PROFILE);
