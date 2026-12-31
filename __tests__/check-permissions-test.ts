/**
 * @jest-environment node
 */
import { comparePermissions } from '../scripts/release/check-permissions';

const named = (name: string) => ({ $: { 'android:name': name } });

describe('comparePermissions', () => {
  const manifest = {
    'uses-permission': [named('VIBRATE'), named('WAKE_LOCK')],
    permission: [named('OWN')],
  };

  it('accepts exactly the expected permissions', () => {
    expect(comparePermissions(manifest, ['WAKE_LOCK', 'VIBRATE'])).toEqual({
      added: [],
      missing: [],
    });
  });

  it('names a permission a library added, also one for later Android versions only', () => {
    const later = { ...manifest, 'uses-permission-sdk-23': [named('CAMERA')] };
    expect(comparePermissions(later, ['VIBRATE'])).toEqual({
      added: ['WAKE_LOCK', 'CAMERA'],
      missing: [],
    });
  });

  it('names an expected permission that is gone', () => {
    expect(comparePermissions(manifest, ['VIBRATE', 'WAKE_LOCK', 'LOCATION'])).toEqual({
      added: [],
      missing: ['LOCATION'],
    });
  });
});
