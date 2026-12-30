import {
  assertReleasableContent,
  buildAppConfig,
  LOCATION_PURPOSE,
  stripUnused,
  UNUSED_COMPONENTS,
  UNUSED_PERMISSIONS,
} from '../app.config';
import { light } from '../src/theme/colors';

const signed = () => ({ placeholder: false, signedOff: true });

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
    expect(() =>
      buildAppConfig('production', () => ({ placeholder: true, signedOff: true })),
    ).toThrow('placeholder');
    expect(() =>
      buildAppConfig('production', () => ({ placeholder: false, signedOff: false })),
    ).toThrow('not signed off');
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

  it('shows the location prompt in Arabic on Arabic iPhones', () => {
    expect(buildAppConfig(undefined).locales).toEqual({
      ar: { ios: { NSLocationWhenInUseUsageDescription: LOCATION_PURPOSE.ar } },
    });
  });

  it('keeps what a release build needs to start through R8', () => {
    const plugins = buildAppConfig(undefined).plugins ?? [];
    const build = plugins.find((p) => Array.isArray(p) && p[0] === 'expo-build-properties');
    const { android } = (build as [string, { android: { extraProguardRules: string } }])[1];
    expect(android.extraProguardRules).toContain(
      '-keep class * extends androidx.room.RoomDatabase { <init>(); }',
    );
  });

  it('does not check content for development builds', () => {
    expect(() => buildAppConfig('development', () => null)).not.toThrow();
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
          $: { 'android:name': '.MainApplication' },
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
});
