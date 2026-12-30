import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import type { ExpoConfig } from 'expo/config';
import { AndroidConfig, withAndroidManifest, type ConfigPlugin } from 'expo/config-plugins';

export const APP_ID = 'com.sbladvisory.werd';

/**
 * The version name shown in the app and in both stores. package.json is its
 * only source (`npm run version:bump`); EAS sets the build number.
 */
export const APP_VERSION = (
  JSON.parse(readFileSync(path.join(__dirname, 'package.json'), 'utf8')) as { version: string }
).version;

/**
 * Permissions removed from the merged Android manifest in production builds.
 * Werd works fully offline, so a production build ships without network access.
 * Development builds keep it because Metro and the dev client need it.
 */
export const PRODUCTION_BLOCKED_PERMISSIONS = ['android.permission.INTERNET'];

type Manifest = AndroidConfig.Manifest.AndroidManifest;

/**
 * Permissions that libraries add and Werd never uses:
 * - push messaging, the install referrer, foreground services and drawing
 *   over other apps;
 * - launcher badge permissions (Werd never sets a badge);
 * - shared storage up to Android 12, declared by the template and by
 *   expo-file-system (Werd keeps its files in its own app storage).
 */
export const UNUSED_PERMISSIONS = [
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_LOCATION',
  'android.permission.READ_APP_BADGE',
  'android.permission.READ_EXTERNAL_STORAGE',
  // In the template's main manifest for the dev menu overlay; debug builds
  // declare it in their own manifest, which this removal does not touch.
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.WRITE_EXTERNAL_STORAGE',
  'com.google.android.c2dm.permission.RECEIVE',
  'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE',
  'com.anddoes.launcher.permission.UPDATE_COUNT',
  'com.android.launcher.permission.INSTALL_SHORTCUT',
  'com.android.launcher.permission.READ_SETTINGS',
  'com.android.launcher.permission.UNINSTALL_SHORTCUT',
  'com.android.launcher.permission.WRITE_SETTINGS',
  'com.htc.launcher.permission.READ_SETTINGS',
  'com.htc.launcher.permission.UPDATE_SHORTCUT',
  'com.huawei.android.launcher.permission.CHANGE_BADGE',
  'com.huawei.android.launcher.permission.READ_SETTINGS',
  'com.huawei.android.launcher.permission.WRITE_SETTINGS',
  'com.majeur.launcher.permission.UPDATE_BADGE',
  'com.oppo.launcher.permission.READ_SETTINGS',
  'com.oppo.launcher.permission.WRITE_SETTINGS',
  'com.sec.android.provider.badge.permission.READ',
  'com.sec.android.provider.badge.permission.WRITE',
  'com.sonyericsson.home.permission.BROADCAST_BADGE',
  'com.sonymobile.home.permission.PROVIDER_INSERT_BADGE',
  'me.everything.badger.permission.BADGE_COUNT_READ',
  'me.everything.badger.permission.BADGE_COUNT_WRITE',
];

/**
 * Components that libraries add and Werd never runs:
 * - expo-location's background location services (Werd reads the location
 *   only while open, so Play's foreground service declaration never applies);
 * - Firebase Cloud Messaging and Google data transport, which expo-notifications
 *   brings for push notifications (Werd schedules local notifications only).
 */
export const UNUSED_COMPONENTS = {
  service: [
    'expo.modules.location.services.LocationTaskService',
    'expo.modules.location.next.locationForegroundService.LocationForegroundService',
    'expo.modules.notifications.service.ExpoFirebaseMessagingService',
    'com.google.firebase.messaging.FirebaseMessagingService',
    'com.google.firebase.components.ComponentDiscoveryService',
    'com.google.android.datatransport.runtime.backends.TransportBackendDiscovery',
    'com.google.android.datatransport.runtime.scheduling.jobscheduling.JobInfoSchedulerService',
  ],
  receiver: [
    'com.google.firebase.iid.FirebaseInstanceIdReceiver',
    'com.google.android.datatransport.runtime.scheduling.jobscheduling.AlarmManagerSchedulerBroadcastReceiver',
  ],
  provider: ['com.google.firebase.provider.FirebaseInitProvider'],
} as const;

const remove = (name: string) => ({ $: { 'android:name': name, 'tools:node': 'remove' } });

/**
 * Marks the unused permissions and components for removal when the manifests
 * merge, and takes Werd off the phone's list of apps with a language of their
 * own (Android 13 and later): Werd has its own language setting, so a choice
 * made there would change nothing.
 */
export function stripUnused(manifest: Manifest): Manifest {
  AndroidConfig.Manifest.ensureToolsAvailable(manifest);
  const root = manifest.manifest;
  const kept = (root['uses-permission'] ?? []).filter(
    (p) => !UNUSED_PERMISSIONS.includes(p.$['android:name']),
  );
  root['uses-permission'] = [...kept, ...UNUSED_PERMISSIONS.map(remove)];

  const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
  delete app.$['android:localeConfig'];
  const record = app as unknown as Record<string, { $: Record<string, string> }[] | undefined>;
  for (const [tag, names] of Object.entries(UNUSED_COMPONENTS)) {
    const others = (record[tag] ?? []).filter((c) => !names.some((n) => n === c.$['android:name']));
    record[tag] = [...others, ...names.map(remove)];
  }
  return manifest;
}

export const withStripUnusedAndroid: ConfigPlugin = (config) =>
  withAndroidManifest(config, (mod) => {
    mod.modResults = stripUnused(mod.modResults);
    return mod;
  });

/** The app's name under the icon and in the system's settings, by the phone's language. */
export const APP_NAME = { en: 'Werd', ar: 'ورد' } as const;

/**
 * The text of the location prompt. iOS shows it in the system dialog; the
 * Arabic one reaches Arabic phones through `locales`.
 */
export const LOCATION_PURPOSE = {
  en: 'Werd uses your location only to calculate prayer times and the Qibla direction.',
  ar: 'يستعمل ورد موقعك فقط لحساب مواقيت الصلاة واتجاه القبلة.',
} as const;

/**
 * Apple's required-reason APIs that React Native and the Expo libraries call,
 * with the reasons Expo's own template declares. The libraries ship their own
 * manifests, but Apple does not always read those from static pods, so the
 * app declares them too. Werd tracks nobody and collects no data.
 */
export const IOS_PRIVACY_MANIFEST = {
  NSPrivacyTracking: false,
  NSPrivacyCollectedDataTypes: [],
  NSPrivacyAccessedAPITypes: [
    {
      NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
      NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
    },
    {
      NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp',
      NSPrivacyAccessedAPITypeReasons: ['0A2A.1', '3B52.1', 'C617.1'],
    },
    {
      NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryDiskSpace',
      NSPrivacyAccessedAPITypeReasons: ['E174.1', '85F4.1'],
    },
    {
      NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategorySystemBootTime',
      NSPrivacyAccessedAPITypeReasons: ['35F9.1'],
    },
  ],
};

const FONTS = 'node_modules/@expo-google-fonts';

// Fonts are embedded at build time, only at the weights the styles ask for
// (see src/theme/typography.ts). On Android the family names below are the
// names used in styles.
const fontPlugin: [string, Record<string, unknown>] = [
  'expo-font',
  {
    android: {
      fonts: [
        {
          fontFamily: 'Amiri',
          fontDefinitions: [
            { path: `${FONTS}/amiri/400Regular/Amiri_400Regular.ttf`, weight: 400 },
          ],
        },
        {
          fontFamily: 'ReadexPro',
          fontDefinitions: [
            { path: `${FONTS}/readex-pro/400Regular/ReadexPro_400Regular.ttf`, weight: 400 },
            { path: `${FONTS}/readex-pro/500Medium/ReadexPro_500Medium.ttf`, weight: 500 },
            { path: `${FONTS}/readex-pro/600SemiBold/ReadexPro_600SemiBold.ttf`, weight: 600 },
          ],
        },
        {
          fontFamily: 'ReemKufi',
          fontDefinitions: [
            { path: `${FONTS}/reem-kufi/600SemiBold/ReemKufi_600SemiBold.ttf`, weight: 600 },
            { path: `${FONTS}/reem-kufi/700Bold/ReemKufi_700Bold.ttf`, weight: 700 },
          ],
        },
      ],
    },
    ios: {
      fonts: [
        `${FONTS}/amiri/400Regular/Amiri_400Regular.ttf`,
        `${FONTS}/readex-pro/400Regular/ReadexPro_400Regular.ttf`,
        `${FONTS}/readex-pro/500Medium/ReadexPro_500Medium.ttf`,
        `${FONTS}/readex-pro/600SemiBold/ReadexPro_600SemiBold.ttf`,
        `${FONTS}/reem-kufi/600SemiBold/ReemKufi_600SemiBold.ttf`,
        `${FONTS}/reem-kufi/700Bold/ReemKufi_700Bold.ttf`,
      ],
    },
  },
];

/** What the release gate needs to know about the generated Azkar bundle. */
export type ContentStatus = {
  placeholder: boolean;
  signedOff: boolean;
  /** Built from the decisions, scripts and Quran text as they are now. */
  current: boolean;
  /** As the build wrote it, with nothing changed since. */
  intact: boolean;
} | null;

const BUNDLE = path.join(__dirname, 'src', 'content', 'generated', 'azkar-bundle.json');

/** What the Azkar bundle is built from, besides the private sources. */
const CONTENT_INPUTS = ['content-public/quran', 'scripts/content', 'src/content'];

/**
 * One hash over the files the Azkar bundle is built from. The build stores it
 * in the bundle. The private sources are not here, but the sign-off in
 * src/content names their hashes. Line endings do not count, since a checkout
 * may change them.
 */
export function contentInputsHash(root = __dirname): string {
  const hash = createHash('sha256');
  const files = CONTENT_INPUTS.flatMap((folder) =>
    readdirSync(path.join(root, folder), { recursive: true, encoding: 'utf8' }).map(
      (file) => `${folder}/${file.replaceAll('\\', '/')}`,
    ),
  )
    .filter(
      (file) => /\.(ts|json|txt|xml)$/.test(file) && !file.startsWith('src/content/generated/'),
    )
    .sort();
  for (const file of files) {
    const text = readFileSync(path.join(root, file), 'latin1').replaceAll('\r\n', '\n');
    hash.update(`${file}\n${text.length}\n`).update(text, 'latin1');
  }
  return hash.digest('hex');
}

/** The hash of a bundle's whole content, without the field that holds this hash. */
export function bundleHash(bundle: object): string {
  const content = JSON.stringify({ ...bundle, bundleSha256: undefined });
  return createHash('sha256').update(content).digest('hex');
}

/** Reads the generated bundle's flags, or null when it has not been built. */
export function readContentStatus(file = BUNDLE): ContentStatus {
  if (!existsSync(file)) return null;
  const bundle = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  return {
    placeholder: bundle.placeholder === true,
    signedOff: bundle.signedOff === true,
    current: bundle.inputsSha256 === contentInputsHash(),
    intact: bundle.bundleSha256 === bundleHash(bundle),
  };
}

/**
 * The release gate: a production build needs the real Azkar, reviewed, signed
 * off and built from the decisions as they are now. Development builds show
 * unreviewed content behind a banner.
 */
export function assertReleasableContent(status: ContentStatus): void {
  if (!status) throw new Error('Release gate: the Azkar bundle has not been built.');
  if (status.placeholder) throw new Error('Release gate: the Azkar bundle is a placeholder.');
  if (!status.intact) {
    throw new Error(
      'Release gate: the Azkar bundle is not as the build wrote it. Run npm run content:release-check first.',
    );
  }
  if (!status.current) {
    throw new Error(
      'Release gate: the Azkar bundle is out of date. Run npm run content:release-check first.',
    );
  }
  if (!status.signedOff) {
    throw new Error(
      'Release gate: the Azkar content is not signed off. See "Signing off" in docs/CONTENT_SOURCES.md.',
    );
  }
}

export function buildAppConfig(
  buildProfile: string | undefined,
  contentStatus: () => ContentStatus = readContentStatus,
): ExpoConfig {
  const isProduction = buildProfile === 'production';
  if (isProduction) assertReleasableContent(contentStatus());

  // Applied around the whole config, so its manifest change runs after the
  // plugins above have added their parts.
  return withStripUnusedAndroid({
    name: APP_NAME.en,
    slug: 'werd',
    // The EAS project that builds the app (https://expo.dev, account sbl-advisory).
    owner: 'sbl-advisory',
    extra: { eas: { projectId: 'c5d82b49-9410-4b66-9ce5-7c08643d844e' } },
    scheme: 'werd',
    version: APP_VERSION,
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'automatic',
    ios: {
      bundleIdentifier: APP_ID,
      // iPhone only. On an iPad the App Store still offers it, shown as an
      // iPhone app.
      supportsTablet: false,
      // Werd uses no encryption beyond the system's, so uploads skip the
      // export compliance question.
      config: { usesNonExemptEncryption: false },
      // Lets the system dialogs use the Arabic strings from `locales`.
      infoPlist: { CFBundleAllowMixedLocalizations: true },
      // Lets prayer alerts through a Focus and the notification summary. EAS
      // turns the capability on for the app ID when it builds.
      entitlements: { 'com.apple.developer.usernotifications.time-sensitive': true },
      privacyManifests: IOS_PRIVACY_MANIFEST,
    },
    locales: {
      ar: {
        ios: {
          CFBundleDisplayName: APP_NAME.ar,
          NSLocationWhenInUseUsageDescription: LOCATION_PURPOSE.ar,
        },
        android: { app_name: APP_NAME.ar },
      },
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
      // Nothing of Werd's goes into the user's Google backup, as the privacy
      // policy says. From Android 12 some makers' phones still copy it when the
      // user moves from an old phone to a new one, which the policy says too.
      allowBackup: false,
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
          backgroundColor: '#F1F4F7',
          dark: { image: './assets/splash-icon-dark.png', backgroundColor: '#0C1434' },
        },
      ],
      [
        'expo-location',
        {
          locationWhenInUsePermission: LOCATION_PURPOSE.en,
          // Werd reads the location only while open, and never motion or
          // temporary full accuracy: leave those prompts out of the iOS app.
          locationAlwaysAndWhenInUsePermission: false,
          locationAlwaysPermission: false,
          motionUsagePermission: false,
          locationFullAccuracyPermission: false,
        },
      ],
      [
        'expo-notifications',
        {
          icon: './assets/notification-icon.png',
          // Cobalt, the default (src/theme/colors.ts). Each notification carries the chosen colour.
          color: '#1C3799',
          // Local notifications only: no push entitlement in the iOS app.
          enableRemoteNotifications: false,
        },
      ],
      'expo-background-task',
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
  });
}

// EAS sets EAS_BUILD_PROFILE during cloud builds. Set it yourself for a local
// production build, for example: EAS_BUILD_PROFILE=production npx expo prebuild
export default (): ExpoConfig => buildAppConfig(process.env.EAS_BUILD_PROFILE);
