/**
 * @jest-environment node
 */
import * as Location from 'expo-location';

import { getDeviceLocation } from '@/features/location/device-location';

let mockPhoneZone = 'Asia/Riyadh';
jest.mock('expo-localization', () => ({ getCalendars: () => [{ timeZone: mockPhoneZone }] }));
jest.mock('expo-location', () => ({
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied' },
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(async () => true),
}));

const permission = Location.requestForegroundPermissionsAsync as jest.Mock;
const position = Location.getCurrentPositionAsync as jest.Mock;

beforeEach(() => {
  jest.resetAllMocks();
  mockPhoneZone = 'Asia/Riyadh';
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('getDeviceLocation', () => {
  it('names a position after the nearest city and takes its time zone', async () => {
    permission.mockResolvedValue({ status: 'granted', canAskAgain: true });
    position.mockResolvedValue({ coords: { latitude: 21.42, longitude: 39.83 } });
    await expect(getDeviceLocation()).resolves.toEqual({
      ok: true,
      location: {
        latitude: 21.42,
        longitude: 39.83,
        cityId: 104515,
        countryCode: 'SA',
        displayName: 'Mecca, Saudi Arabia',
        displayNameAr: 'مكة المكرمة، المملكة العربية السعودية',
        timeZone: 'Asia/Riyadh',
        phoneTimeZone: 'Asia/Riyadh',
        source: 'device',
      },
    });
    expect(position).toHaveBeenCalledWith(
      expect.objectContaining({ mayShowUserSettingsDialog: false }),
    );
  });

  it('keeps the phone time zone far from any city', async () => {
    mockPhoneZone = 'Asia/Tokyo';
    permission.mockResolvedValue({ status: 'granted', canAskAgain: true });
    position.mockResolvedValue({ coords: { latitude: -30, longitude: -140 } });
    await expect(getDeviceLocation()).resolves.toEqual({
      ok: true,
      location: {
        latitude: -30,
        longitude: -140,
        cityId: null,
        countryCode: null,
        displayName: '30.000° S, 140.000° W',
        displayNameAr: '\u206630.000°\u2069 ج، \u2066140.000°\u2069 غ',
        timeZone: 'Asia/Tokyo',
        phoneTimeZone: 'Asia/Tokyo',
        source: 'device',
      },
    });
  });

  it('tells a refusal that can be asked again from one that cannot', async () => {
    permission.mockResolvedValue({ status: 'denied', canAskAgain: true });
    await expect(getDeviceLocation()).resolves.toEqual({ ok: false, reason: 'denied' });
    permission.mockResolvedValue({ status: 'denied', canAskAgain: false });
    await expect(getDeviceLocation()).resolves.toEqual({ ok: false, reason: 'blocked' });
    expect(position).not.toHaveBeenCalled();
  });

  it('says that location is off only when the phone says so', async () => {
    permission.mockResolvedValue({ status: 'granted', canAskAgain: true });
    position.mockRejectedValue(new Error('no fix'));
    const services = Location.hasServicesEnabledAsync as jest.Mock;
    services.mockResolvedValue(false);
    await expect(getDeviceLocation()).resolves.toEqual({ ok: false, reason: 'servicesOff' });
    services.mockRejectedValue(new Error('no answer'));
    await expect(getDeviceLocation()).resolves.toEqual({ ok: false, reason: 'unavailable' });
  });

  it('reports a failed permission request or position read as unavailable', async () => {
    (Location.hasServicesEnabledAsync as jest.Mock).mockResolvedValue(true);
    permission.mockRejectedValue(new Error('no activity'));
    await expect(getDeviceLocation()).resolves.toEqual({ ok: false, reason: 'unavailable' });
    permission.mockResolvedValue({ status: 'granted', canAskAgain: true });
    position.mockRejectedValue(new Error('no fix'));
    await expect(getDeviceLocation()).resolves.toEqual({ ok: false, reason: 'unavailable' });
  });
});
