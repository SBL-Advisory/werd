import { assertReleasableContent, buildAppConfig } from '../app.config';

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

  it('does not check content for development builds', () => {
    expect(() => buildAppConfig('development', () => null)).not.toThrow();
  });
});
