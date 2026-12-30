import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The widget module sets the planned alerts again, after exact alarms are
 * allowed or turned off, by sending expo-notifications the broadcast it takes
 * after a restart. It knows the receiver and the action by name only, so a
 * new version of the library could end this without any error.
 */
const EXPO = join(process.cwd(), 'node_modules/expo-notifications/android/src/main');

function read(...path: string[]): string {
  return readFileSync(join(...path), 'utf8');
}

function constant(name: string): string {
  const source = read(
    process.cwd(),
    'modules/werd-widgets/android/src/main/java/com/sbladvisory/werd/widgets/AlertAlarms.kt',
  );
  const value = new RegExp(`const val ${name} = "([^"]+)"`).exec(source)?.[1];
  if (value === undefined) throw new Error(`${name} is not in AlertAlarms.kt`);
  return value;
}

describe('the broadcast that sets the planned alerts again', () => {
  const service = read(EXPO, 'java/expo/modules/notifications/service/NotificationsService.kt');

  it('names the receiver of the installed expo-notifications', () => {
    const [, name] = /^(.*)\.service\.NotificationsService$/.exec(constant('RECEIVER')) ?? [];
    expect(name).toBe('expo.modules.notifications');
    expect(service).toContain(`package ${name}.service\n`);
    expect(read(EXPO, 'AndroidManifest.xml')).toMatch(
      /<receiver\s+android:name="\.service\.NotificationsService"/,
    );
    expect(read(EXPO, '../../build.gradle')).toContain(`namespace "${name}"`);
  });

  it('sends an action that receiver sets the alerts again for', () => {
    const actions = /val SETUP_ACTIONS = listOf\(([^)]*)\)/.exec(service)?.[1];
    expect(actions).toContain(`"${constant('SETUP_ACTION')}"`);
    expect(service).toMatch(
      /if \(SETUP_ACTIONS\.contains\(intent\.action\)\) \{\s+onSetupScheduledNotifications\(/,
    );
  });
});
