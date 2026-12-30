/**
 * @jest-environment node
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const MAIN = 'modules/werd-sounds/android/src/main';
const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

/**
 * The receiver that stands in for the one of expo-notifications. What it does
 * is tested in Kotlin, on the installed library (AlertServiceTest.kt).
 */
describe('the receiver of the alerts on Android 12', () => {
  const service = '<receiver\\s+android:name="\\.AlertService"';
  const manifest = read(`${MAIN}/AndroidManifest.xml`);

  it.each([
    ['values', 'false'],
    ['values-v31', 'true'],
    ['values-v33', 'false'],
  ])('is there on Android 12 and 12L alone: %s says %s', (folder, enabled) => {
    expect(manifest).toMatch(
      new RegExp(`${service}\\s+android:enabled="@bool/werd_checks_alert_sounds"`),
    );
    expect(read(`${MAIN}/res/${folder}/bools.xml`)).toContain(
      `<bool name="werd_checks_alert_sounds">${enabled}</bool>`,
    );
  });

  it('goes before the one of the library', () => {
    const priority = (xml: string) =>
      Number(/<receiver[\s\S]*?<intent-filter android:priority="(-?\d+)"/.exec(xml)![1]);
    const library = read('node_modules/expo-notifications/android/src/main/AndroidManifest.xml');
    expect(priority(manifest)).toBeGreaterThan(priority(library));
  });

  it('knows the channels by the names the app gives them', () => {
    const kotlin = read(`${MAIN}/java/com/sbladvisory/werd/sounds/AlertService.kt`);
    const { channelOf } = jest.requireActual('@/features/notifications/domain/sounds');
    const named = (constant: string) =>
      new RegExp(`const val ${constant} = "([^"]+)"`).exec(kotlin)![1]!;
    expect(channelOf({ kind: 'default' })).toBe(named('DEFAULT_PRAYER_CHANNEL'));
    const chosen = channelOf({ kind: 'file', uri: 'content://1', name: '' });
    expect(chosen.startsWith(named('CHOSEN_SOUND_PREFIX'))).toBe(true);
  });
});
