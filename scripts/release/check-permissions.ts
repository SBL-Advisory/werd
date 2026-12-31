// npm run check:permissions - fails when the permissions of the Android release
// build differ from the list below, for example after a library update. Build
// the merged manifest first. It needs no signing, but Gradle bundles the
// JavaScript for it, so there has to be an Azkar bundle:
//   npm run content:placeholder   (leaves a real bundle in place)
//   npx expo prebuild -p android --no-install
//   cd android && ./gradlew :app:processReleaseMainManifest
import { existsSync } from 'node:fs';
import path from 'node:path';

import { AndroidConfig } from 'expo/config-plugins';

import { APP_ID, PRODUCTION_BLOCKED_PERMISSIONS } from '../../app.config';

/** Everything the app on Play asks for. Add to it only what the app needs and the privacy policy covers. */
export const PLAY_PERMISSIONS = [
  'android.permission.ACCESS_COARSE_LOCATION',
  'android.permission.ACCESS_FINE_LOCATION',
  // Declared by WorkManager, which runs the background task. It only tells whether there is a network.
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.VIBRATE',
  'android.permission.WAKE_LOCK',
  // AndroidX's own, held by no other app: it keeps the app's receivers private.
  `${APP_ID}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`,
];

const MERGED_MANIFEST = path.join(
  __dirname,
  '../../android/app/build/intermediates/merged_manifest/release/processReleaseMainManifest/AndroidManifest.xml',
);

/** What a merged manifest asks for beyond `allowed`, and what it no longer asks for. */
export function comparePermissions(
  manifest: Record<string, unknown>,
  allowed: readonly string[],
): { added: string[]; missing: string[] } {
  // Besides uses-permission there is uses-permission-sdk-23, for Android 6 and later.
  const found = Object.entries(manifest)
    .filter(([tag]) => tag.startsWith('uses-permission'))
    .flatMap(([, entries]) => entries as { $: { 'android:name': string } }[])
    .map((entry) => entry.$['android:name']);
  return {
    added: [...new Set(found)].filter((name) => !allowed.includes(name)),
    missing: allowed.filter((name) => !found.includes(name)),
  };
}

async function main(): Promise<void> {
  if (!existsSync(MERGED_MANIFEST)) {
    throw new Error(`No merged release manifest at ${MERGED_MANIFEST}. Build it first.`);
  }
  const { manifest } = await AndroidConfig.Manifest.readAndroidManifestAsync(MERGED_MANIFEST);
  // Only a production build blocks these, and it needs the private content.
  const allowed = [...PLAY_PERMISSIONS, ...PRODUCTION_BLOCKED_PERMISSIONS];
  const { added, missing } = comparePermissions(manifest, allowed);
  if (added.length > 0 || missing.length > 0) {
    console.error('The release build asks for other permissions than expected:');
    for (const name of added) console.error(`  new: ${name}`);
    for (const name of missing) console.error(`  gone: ${name}`);
    console.error(
      'Remove a new one with UNUSED_PERMISSIONS in app.config.ts, or change PLAY_PERMISSIONS in ' +
        'scripts/release/check-permissions.ts with the privacy policy and the Play declarations.',
    );
    process.exit(1);
  }
  console.log(`The release build asks for the ${PLAY_PERMISSIONS.length} expected permissions.`);
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
