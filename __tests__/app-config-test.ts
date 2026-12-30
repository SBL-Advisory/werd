import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  assertReleasableContent,
  buildAppConfig,
  bundleHash,
  contentInputsHash,
  LOCATION_PURPOSE,
  readContentStatus,
  stripUnused,
  UNUSED_COMPONENTS,
  UNUSED_PERMISSIONS,
} from '../app.config';
import { Card } from '../src/components/card';
import { ar } from '../src/i18n/ar';
import { en } from '../src/i18n/en';
import { light } from '../src/theme/colors';

const signed = () => ({ placeholder: false, signedOff: true, current: true, intact: true });

describe('buildAppConfig', () => {
  it('uses the permanent application ID on both platforms', () => {
    const config = buildAppConfig(undefined);
    expect(config.android?.package).toBe('com.sbladvisory.werd');
    expect(config.ios?.bundleIdentifier).toBe('com.sbladvisory.werd');
  });

  it('blocks the internet permission in production builds', () => {
    const config = buildAppConfig('production', signed);
    expect(config.android?.blockedPermissions).toContain('android.permission.INTERNET');
  });

  it.each([undefined, 'development', 'preview'])(
    'keeps the internet permission for the %s profile',
    (profile) => {
      const config = buildAppConfig(profile);
      expect(config.android?.blockedPermissions).toEqual([]);
    },
  );

  it('refuses a production build without signed-off content', () => {
    expect(() => buildAppConfig('production', () => null)).toThrow('has not been built');
    expect(() => buildAppConfig('production', () => ({ ...signed(), placeholder: true }))).toThrow(
      'placeholder',
    );
    expect(() => buildAppConfig('production', () => ({ ...signed(), signedOff: false }))).toThrow(
      'not signed off',
    );
    expect(() => buildAppConfig('production', () => ({ ...signed(), current: false }))).toThrow(
      'out of date',
    );
    expect(() => buildAppConfig('production', () => ({ ...signed(), intact: false }))).toThrow(
      'not as the build wrote it',
    );
    expect(() => assertReleasableContent(signed())).not.toThrow();
  });

  it('makes the iOS app for iPhone only', () => {
    const ios = buildAppConfig(undefined).ios;
    expect(ios?.supportsTablet).toBe(false);
    expect(ios?.config?.usesNonExemptEncryption).toBe(false);
    expect(ios?.privacyManifests?.NSPrivacyTracking).toBe(false);
  });

  it('may send time sensitive notifications on iPhone, and no pushes', () => {
    expect(buildAppConfig(undefined).ios?.entitlements).toEqual({
      'com.apple.developer.usernotifications.time-sensitive': true,
    });
  });

  it("tints notifications in the app's cobalt", () => {
    const plugins = buildAppConfig(undefined).plugins ?? [];
    const notifications = plugins.find((p) => Array.isArray(p) && p[0] === 'expo-notifications');
    expect((notifications as [string, { color: string }])[1].color).toBe(light.accent);
  });

  it('asks for no iOS push entitlement and only the when-in-use location prompt', () => {
    const plugins = buildAppConfig(undefined).plugins ?? [];
    const options = (name: string) =>
      (
        plugins.find((p) => Array.isArray(p) && p[0] === name) as [string, Record<string, unknown>]
      )[1];
    expect(options('expo-notifications').enableRemoteNotifications).toBe(false);
    const location = options('expo-location');
    expect(location.locationWhenInUsePermission).toBe(LOCATION_PURPOSE.en);
    for (const key of [
      'locationAlwaysAndWhenInUsePermission',
      'locationAlwaysPermission',
      'motionUsagePermission',
      'locationFullAccuracyPermission',
    ]) {
      expect(location[key]).toBe(false);
    }
  });

  it('shows the name and the location prompt in Arabic on Arabic phones', () => {
    const config = buildAppConfig(undefined);
    expect(config.name).toBe(en.app.name);
    expect(config.locales).toEqual({
      ar: {
        ios: {
          CFBundleDisplayName: ar.app.name,
          NSLocationWhenInUseUsageDescription: LOCATION_PURPOSE.ar,
        },
        android: { app_name: ar.app.name },
      },
    });
  });

  // R8 strips the constructor otherwise, and a release build crashes at start.
  it('has WorkManager keep its database through R8, by a rule of expo-background-task', () => {
    const library = path.join(__dirname, '../node_modules/expo-background-task/android');
    expect(readFileSync(path.join(library, 'proguard-rules.pro'), 'utf8')).toContain(
      '-keep class * extends androidx.room.RoomDatabase { <init>(); }',
    );
    expect(readFileSync(path.join(library, 'build.gradle'), 'utf8')).toContain(
      'consumerProguardFiles("proguard-rules.pro")',
    );
  });

  it('compiles the components, here in the tests as in the app', () => {
    expect(buildAppConfig(undefined).experiments?.reactCompiler).toBe(true);
    expect(String(Card)).toContain('react.memo_cache_sentinel');
  });

  it('does not check content for development builds', () => {
    expect(() => buildAppConfig('development', () => null)).not.toThrow();
  });
});

describe('readContentStatus', () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'werd-content-status-'));
  const file = path.join(folder, 'bundle.json');
  afterAll(() => rmSync(folder, { recursive: true }));

  it('finds a bundle current only when it was built from the inputs as they are now', () => {
    const status = (inputsSha256: string | null) => {
      const bundle = { placeholder: false, signedOff: true, inputsSha256 };
      writeFileSync(file, JSON.stringify({ ...bundle, bundleSha256: bundleHash(bundle) }));
      return readContentStatus(file);
    };
    expect(status(contentInputsHash())).toEqual(signed());
    expect(status('0'.repeat(64))).toEqual({ ...signed(), current: false });
    expect(status(null)).toEqual({ ...signed(), current: false });
  });

  it('finds a bundle that was edited after the build', () => {
    const built = {
      placeholder: false,
      signedOff: false,
      inputsSha256: contentInputsHash(),
      items: [{ id: 'dorar-1', arabic: 'Wording one' }],
    };
    const status = (bundle: object) => {
      writeFileSync(file, JSON.stringify({ ...bundle, bundleSha256: bundleHash(built) }));
      return readContentStatus(file);
    };
    expect(status(built)).toEqual({ ...signed(), signedOff: false });
    const edited = { ...built, items: [{ id: 'dorar-1', arabic: 'Wording two' }] };
    expect(status(edited)?.intact).toBe(false);
    expect(status({ ...built, signedOff: true })?.intact).toBe(false);
  });

  it('gives another hash when a decision changes, and the same one for other line endings', () => {
    const root = path.join(folder, 'repo');
    for (const input of ['content-public/quran', 'scripts/content', 'src/content']) {
      cpSync(path.join(__dirname, '..', input), path.join(root, input), { recursive: true });
    }
    const before = contentInputsHash(root);
    expect(before).toBe(contentInputsHash());

    const decisions = path.join(root, 'src/content/disputed.ts');
    const text = readFileSync(decisions, 'utf8').replaceAll('\r\n', '\n');
    writeFileSync(decisions, text.replaceAll('\n', '\r\n'));
    expect(contentInputsHash(root)).toBe(before);
    writeFileSync(decisions, text.replace("'confirmed' }", "'rejected' }"));
    expect(contentInputsHash(root)).not.toBe(before);

    // The generated bundle holds the hash, so it is not part of it.
    writeFileSync(decisions, text);
    mkdirSync(path.join(root, 'src/content/generated'), { recursive: true });
    writeFileSync(path.join(root, 'src/content/generated/azkar-bundle.json'), '{}');
    expect(contentInputsHash(root)).toBe(before);
  });
});

describe('stripUnused', () => {
  const manifest = () => ({
    manifest: {
      $: { 'xmlns:android': 'http://schemas.android.com/apk/res/android' },
      'uses-permission': [
        { $: { 'android:name': 'android.permission.POST_NOTIFICATIONS' } },
        { $: { 'android:name': 'com.google.android.c2dm.permission.RECEIVE' } },
      ],
      application: [
        {
          $: { 'android:name': '.MainApplication', 'android:localeConfig': '@xml/locales_config' },
          service: [{ $: { 'android:name': 'com.example.KeptService' } }],
        },
      ],
    },
  });

  it('marks every unused permission and component for removal and keeps the rest', () => {
    const result = stripUnused(manifest() as never) as unknown as ReturnType<typeof manifest>;
    const root = result.manifest;
    expect(root.$).toHaveProperty('xmlns:tools');
    const permissions = root['uses-permission'];
    expect(permissions).toContainEqual({
      $: { 'android:name': 'android.permission.POST_NOTIFICATIONS' },
    });
    for (const name of UNUSED_PERMISSIONS) {
      expect(permissions).toContainEqual({ $: { 'android:name': name, 'tools:node': 'remove' } });
    }
    // The library's own entry is replaced by the removal, not kept beside it.
    expect(
      permissions.filter(
        (p) => p.$['android:name'] === 'com.google.android.c2dm.permission.RECEIVE',
      ),
    ).toHaveLength(1);

    const app = root.application[0] as unknown as Record<string, { $: Record<string, string> }[]>;
    expect(app.service).toContainEqual({ $: { 'android:name': 'com.example.KeptService' } });
    for (const [tag, names] of Object.entries(UNUSED_COMPONENTS)) {
      for (const name of names) {
        expect(app[tag]).toContainEqual({ $: { 'android:name': name, 'tools:node': 'remove' } });
      }
    }
  });

  // Werd's language is chosen in Werd: one chosen there would change nothing.
  it("takes Werd off Android's list of apps with a language of their own", () => {
    const result = stripUnused(manifest() as never) as unknown as ReturnType<typeof manifest>;
    expect(result.manifest.application[0]?.$).toEqual({ 'android:name': '.MainApplication' });
  });
});
