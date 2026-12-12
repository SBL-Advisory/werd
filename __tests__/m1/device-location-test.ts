/**
 * @jest-environment node
 */
import * as Location from 'expo-location';

import { getDeviceLocation } from '@/features/location/device-location';

jest.mock('expo-localization', () => ({ getCalendars: () => [{ timeZone: 'Asia/Riyadh' }] }));
jest.mock('expo-location', () => ({
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied' },
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

const permission = Location.requestForegroundPermissionsAsync as jest.Mock;
const position = Location.getCurrentPositionAsync as jest.Mock;

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('getDeviceLocation', () => {
  it('saves the position with the device time zone', async () => {
    permission.mockResolvedValue({ status: 'granted', canAskAgain: true });
    position.mockResolvedValue({ coords: { latitude: 1.5, longitude: 2.5 } });
    await expect(getDeviceLocation('Here')).resolves.toEqual({
      ok: true,
      location: {
        latitude: 1.5,
        longitude: 2.5,
        displayName: 'Here',
        timeZone: 'Asia/Riyadh',
        source: 'device',
      },
    });
    expect(position).toHaveBeenCalledWith(
      expect.objectContaining({ mayShowUserSettingsDialog: false }),
    );
  });

  it('tells a refusal that can be asked again from one that cannot', async () => {
    permission.mockResolvedValue({ status: 'denied', canAskAgain: true });
    await expect(getDeviceLocation('Here')).resolves.toEqual({ ok: false, reason: 'denied' });
    permission.mockResolvedValue({ status: 'denied', canAskAgain: false });
    await expect(getDeviceLocation('Here')).resolves.toEqual({ ok: false, reason: 'blocked' });
    expect(position).not.toHaveBeenCalled();
  });

  it('reports a failed permission request or position read as unavailable', async () => {
    permission.mockRejectedValue(new Error('no activity'));
    await expect(getDeviceLocation('Here')).resolves.toEqual({ ok: false, reason: 'unavailable' });
    permission.mockResolvedValue({ status: 'granted', canAskAgain: true });
    position.mockRejectedValue(new Error('no fix'));
    await expect(getDeviceLocation('Here')).resolves.toEqual({ ok: false, reason: 'unavailable' });
  });
});
