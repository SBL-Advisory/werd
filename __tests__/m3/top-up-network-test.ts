import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { buildAppConfig } from '../../app.config';

/**
 * expo-background-task lets the top-up run only while the phone has a network.
 * Werd has no internet permission, and for an app that targets Android 17 (37)
 * Android 15 and later then report no network at all, so the top-up would never
 * run again, without any error. See "no internet permission" in
 * docs/DECISIONS.md for what to do when this fails.
 */
const read = (path: string) => readFileSync(join(process.cwd(), 'node_modules', path), 'utf8');

function targetSdk(): number {
  const plugins = buildAppConfig(undefined).plugins ?? [];
  const build = plugins.find((p) => Array.isArray(p) && p[0] === 'expo-build-properties');
  const own = (build as [string, { android?: { targetSdkVersion?: number } }] | undefined)?.[1];
  const catalog = read('react-native/gradle/libs.versions.toml');
  return own?.android?.targetSdkVersion ?? Number(/^targetSdk = "(\d+)"/m.exec(catalog)?.[1]);
}

/**
 * Whether the top-up runs without a network. Only when its source says so in
 * words this knows: a call Expo has rewritten needs a person to read it.
 */
function runsOffline(scheduler: string): boolean {
  const asked = [...scheduler.matchAll(/setRequiredNetwork\w*\(\s*([^)]*?)\s*\)/g)];
  return asked.length > 0 && asked.every(([, type]) => type === 'NetworkType.NOT_REQUIRED');
}

it('does not target Android 17 while the background top-up needs a network', () => {
  const target = targetSdk();
  expect(target).toBeGreaterThanOrEqual(36);
  const scheduler = read(
    'expo-background-task/android/src/main/java/expo/modules/backgroundtask/BackgroundTaskScheduler.kt',
  );
  expect({ target, works: target < 37 || runsOffline(scheduler) }).toEqual({ target, works: true });
});

const NONE = '.setRequiredNetworkType(NetworkType.NOT_REQUIRED)';

it.each([
  ['asks for none', NONE, true],
  ['asks for none, twice', `${NONE}\n${NONE}`, true],
  ['asks for one', '.setRequiredNetworkType(NetworkType.CONNECTED)', false],
  [
    'asks for one in one of two places',
    `${NONE}\n.setRequiredNetworkType(NetworkType.CONNECTED)`,
    false,
  ],
  ['takes it from an option', '.setRequiredNetworkType(options.networkType)', false],
  [
    'decides as it runs',
    '.setRequiredNetworkType(if (offline) NetworkType.NOT_REQUIRED else NetworkType.CONNECTED)',
    false,
  ],
  [
    'asks in another way',
    `${NONE}\n.setRequiredNetworkRequest(request, NetworkType.CONNECTED)`,
    false,
  ],
  ['no longer has the call', 'Constraints.Builder().build()', false],
])('knows whether the top-up runs offline when Expo %s', (_, source, offline) => {
  expect(runsOffline(source)).toBe(offline);
});
