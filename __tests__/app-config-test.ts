import { buildAppConfig } from '../app.config';

describe('buildAppConfig', () => {
  it('uses the permanent application ID on both platforms', () => {
    const config = buildAppConfig(undefined);
    expect(config.android?.package).toBe('com.sbladvisory.werd');
    expect(config.ios?.bundleIdentifier).toBe('com.sbladvisory.werd');
  });

  it('blocks the internet permission in production builds', () => {
    const config = buildAppConfig('production');
    expect(config.android?.blockedPermissions).toContain('android.permission.INTERNET');
  });

  it.each([undefined, 'development', 'preview'])(
    'keeps the internet permission for the %s profile',
    (profile) => {
      const config = buildAppConfig(profile);
      expect(config.android?.blockedPermissions).toEqual([]);
    },
  );
});
