import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { AccessibilityInfo, AppState, Platform, type AppStateStatus } from 'react-native';

import QiblaScreen from '@/app/(tabs)/qibla';
import { decimalYear, magneticDeclination } from '@/features/qibla/domain/declination';
import { KAABA, qiblaBearing } from '@/features/qibla/domain/qibla';
import { RESTART_MS } from '@/features/qibla/use-heading';
import { POSITION_TIMEOUT_MS } from '@/features/qibla/use-phone-position';
import { readyI18n } from '@/i18n';
import { en } from '@/i18n/en';
import { useSettings } from '@/state/settings-store';
import type { UserLocation } from '@/state/settings-types';

type Listener = (reading: { heading: number; accuracy: number }) => void;

// The compass of Android's module.
const mockListeners = new Set<Listener>();
jest.mock('../../modules/werd-heading', () => ({
  WerdHeading: {
    addListener: (_event: string, listener: Listener) => {
      mockListeners.add(listener);
      return { remove: () => mockListeners.delete(listener) };
    },
  },
}));

// Leaving and entering the tab.
let mockFocused = true;
const mockFocusChanged = new Set<() => void>();
jest.mock('expo-router', () => {
  const { useEffect, useState } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: jest.fn() }),
    useFocusEffect: (effect: () => void | (() => void)) => {
      const [focused, setFocused] = useState(mockFocused);
      useEffect(() => {
        const update = () => setFocused(mockFocused);
        mockFocusChanged.add(update);
        return () => void mockFocusChanged.delete(update);
      }, []);
      useEffect(() => (focused ? effect() : undefined), [focused, effect]);
    },
  };
});
let mockDeviceName = 'iPhone';
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    get deviceName() {
      return mockDeviceName;
    },
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual<typeof import('react-native')>('react-native').View,
}));
let mockPhoneZone = 'Asia/Riyadh';
jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: mockPhoneZone }],
  getLocales: () => [],
}));
jest.mock('expo-location', () => ({
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied', UNDETERMINED: 'undetermined' },
  Accuracy: { Highest: 5 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  watchHeadingAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

// Loading the screen takes long on a busy machine.
jest.setTimeout(60_000);

const readPermission = Location.getForegroundPermissionsAsync as jest.Mock;
const askPermission = Location.requestForegroundPermissionsAsync as jest.Mock;
const watchHeading = Location.watchHeadingAsync as jest.Mock;
const watchPosition = Location.watchPositionAsync as jest.Mock;
const askPosition = Location.getCurrentPositionAsync as jest.Mock;
const removeHeading = jest.fn();
const removePosition = jest.fn();

const GRANTED = { status: 'granted', canAskAgain: true };
const ASKABLE = { status: 'undetermined', canAskAgain: true };
const BLOCKED = { status: 'denied', canAskAgain: false };

const place = (latitude: number, longitude: number): UserLocation => ({
  latitude,
  longitude,
  cityId: 1,
  countryCode: null,
  displayName: 'Test city',
  displayNameAr: null,
  timeZone: 'Asia/Riyadh',
  source: 'manual',
});
const CAIRO = place(30.06263, 31.24967);
const MAKKAH = place(21.42664, 39.82563);
const JEDDAH = place(21.49012, 39.18624);

/** What the compass reads when the top of the screen is `off` degrees past the Qibla. */
function magnetic(at: { latitude: number; longitude: number }, off = 0): number {
  const bearing = qiblaBearing(at.latitude, at.longitude)!;
  const declination = magneticDeclination(at.latitude, at.longitude, decimalYear(new Date()));
  return (bearing - declination + off + 720) % 360;
}

const pass = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
const appListeners = new Set<(state: AppStateStatus) => void>();
const appState = (state: AppStateStatus) => appListeners.forEach((listener) => listener(state));
const spoken = () => (AccessibilityInfo.announceForAccessibility as jest.Mock).mock.calls.flat();

/** A reading from the phone's compass, given time to settle on screen. */
async function read(heading: number, accuracy = 3) {
  await act(async () => {
    if (Platform.OS === 'android') mockListeners.forEach((send) => send({ heading, accuracy }));
    else watchHeading.mock.lastCall[0]({ magHeading: heading, trueHeading: -1, accuracy });
  });
  await pass(2000);
  // The change of words is spoken after it is drawn.
  await pass(2000);
}

/** A position from the phone. */
const locate = (latitude: number, longitude: number, accuracy: number, age = 0) =>
  act(async () => {
    const timestamp = Date.now() - age;
    watchPosition.mock.lastCall[1]({ coords: { latitude, longitude, accuracy }, timestamp });
  });

async function setFocus(focused: boolean) {
  await act(async () => {
    mockFocused = focused;
    mockFocusChanged.forEach((update) => update());
  });
}

async function open(os: 'ios' | 'android', location: UserLocation | null) {
  jest.replaceProperty(Platform, 'OS', os);
  useSettings.setState({ language: 'en', location });
  await render(<QiblaScreen />);
  await pass(0);
}

const facing = () => screen.queryByText(en.qibla.facing);
const calibrate = () => screen.queryByText(en.qibla.calibrate);
const dial = () => screen.queryByRole('image');
/** The pointer at the top of the dial, drawn only for a live compass. */
const pointer = () => JSON.stringify(screen.toJSON()).includes('RNSVGPath');

beforeEach(async () => {
  jest.useFakeTimers();
  mockFocused = true;
  mockPhoneZone = 'Asia/Riyadh';
  appListeners.clear();
  mockDeviceName = 'iPhone';
  mockListeners.clear();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  (AccessibilityInfo.announceForAccessibility as jest.Mock).mockClear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const change = listener as (state: AppStateStatus) => void;
    appListeners.add(change);
    return { remove: () => appListeners.delete(change) } as unknown as ReturnType<
      typeof AppState.addEventListener
    >;
  });
  readPermission.mockReset().mockResolvedValue(GRANTED);
  askPermission.mockReset().mockResolvedValue(GRANTED);
  removeHeading.mockReset();
  removePosition.mockReset();
  watchHeading.mockReset().mockResolvedValue({ remove: removeHeading });
  watchPosition.mockReset().mockResolvedValue({ remove: removePosition });
  askPosition.mockReset().mockRejectedValue(new Error('no position'));
  await readyI18n('en');
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('on Android', () => {
  it('says which way to turn, and when the phone faces the Qibla', async () => {
    await open('android', CAIRO);
    await read(magnetic(CAIRO, -40));
    expect(screen.getByText('Turn right 40°')).toBeTruthy();
    expect(facing()).toBeNull();
    await read(magnetic(CAIRO, 30));
    expect(screen.getByText('Turn left 30°')).toBeTruthy();
    await read(magnetic(CAIRO, 3));
    expect(facing()).toBeTruthy();
    expect(calibrate()).toBeNull();
    expect(spoken().at(-1)).toBe(en.qibla.facing);
  });

  it('needs no permission, and does not even look at it', async () => {
    readPermission.mockResolvedValue(BLOCKED);
    await open('android', CAIRO);
    await read(magnetic(CAIRO));
    expect(facing()).toBeTruthy();
    expect(readPermission).not.toHaveBeenCalled();
    expect(watchHeading).not.toHaveBeenCalled();
    expect(watchPosition).not.toHaveBeenCalled();
  });

  it.each([0, 1])('asks for calibration instead of saying facing, at accuracy %i', async (low) => {
    await open('android', CAIRO);
    await read(magnetic(CAIRO), low);
    expect(facing()).toBeNull();
    expect(calibrate()).toBeTruthy();
    expect(screen.getByText(en.qibla.maybeAhead)).toBeTruthy();
    expect(spoken()).toEqual([`${en.qibla.calibrate}\n${en.qibla.maybeAhead}`]);
    // The turn stays on screen: some phones never get better.
    await read(magnetic(CAIRO, -40), low);
    expect(screen.getByText('Turn right 40°')).toBeTruthy();
    // Once the compass is good again, the words change with it.
    await read(magnetic(CAIRO));
    expect(calibrate()).toBeNull();
    expect(facing()).toBeTruthy();
  });

  it('speaks the request to calibrate once, then only the direction', async () => {
    await open('android', CAIRO);
    await read(magnetic(CAIRO, -40), 0);
    await read(magnetic(CAIRO, 40), 0);
    await read(magnetic(CAIRO), 0);
    expect(spoken()).toEqual([
      `${en.qibla.calibrate}\nTurn right 40°`,
      expect.stringMatching(/^Turn left \d+°$/),
      en.qibla.maybeAhead,
    ]);
    // Good again, then poor again: that is news.
    await read(magnetic(CAIRO), 3);
    await read(magnetic(CAIRO), 0);
    expect(spoken().slice(3)).toEqual([
      en.qibla.facing,
      `${en.qibla.calibrate}\n${en.qibla.maybeAhead}`,
    ]);
  });

  it('relies on the middle accuracy', async () => {
    await open('android', CAIRO);
    await read(magnetic(CAIRO), 2);
    expect(facing()).toBeTruthy();
  });

  it('draws no pointer until there is a reading, and says so above the dial', async () => {
    await open('android', CAIRO);
    expect(dial()).toBeTruthy();
    expect(pointer()).toBe(false);
    expect(screen.queryByText(/The compass is not moving/)).toBeNull();
    await pass(4000);
    const order = JSON.stringify(screen.toJSON());
    expect(order.indexOf('The compass is not moving')).toBeGreaterThan(0);
    expect(order.indexOf('The compass is not moving')).toBeLessThan(order.indexOf('Qibla compass'));
    expect(facing()).toBeNull();
    await read(magnetic(CAIRO));
    expect(pointer()).toBe(true);
    expect(screen.queryByText(/The compass is not moving/)).toBeNull();
  });

  it('says nothing and runs no compass without a saved location', async () => {
    await open('android', null);
    expect(mockListeners.size).toBe(0);
    await read(0);
    expect(screen.getByText(en.qibla.noLocationBody)).toBeTruthy();
    expect(spoken()).toEqual([]);
    // The place is set here, not in the settings.
    expect(screen.getByRole('button', { name: en.onboarding.useDeviceLocation })).toBeTruthy();
    expect(screen.getByRole('button', { name: en.location.chooseCity })).toBeTruthy();
  });

  describe('with the phone on another time zone than when the place was saved', () => {
    const inCairo = { ...CAIRO, timeZone: 'Africa/Cairo', phoneTimeZone: 'Africa/Cairo' };
    const fromCairo = en.qibla.fromPlace.replace('{{place}}', 'Test city');

    it('asks where the user is, and never says that the phone faces the Qibla', async () => {
      await open('android', inCairo);
      await read(magnetic(CAIRO));
      expect(screen.getByText(en.travel.short)).toBeTruthy();
      expect(facing()).toBeNull();
      expect(screen.getByText(fromCairo)).toBeTruthy();
      expect(spoken()).toEqual([`${fromCairo}\n${en.qibla.maybeAhead}`]);
      expect(dial()?.props.accessibilityLabel).toContain(fromCairo);
    });

    it('says from where also when the compass is poor, on the screen and aloud', async () => {
      await open('android', inCairo);
      await read(magnetic(CAIRO), 0);
      const both = `${en.qibla.calibrate}\n${fromCairo}`;
      expect(screen.getByText(both)).toBeTruthy();
      expect(spoken()).toEqual([`${both}\n${en.qibla.maybeAhead}`]);
    });

    it('stays in doubt when the user keeps the place, until the phone is back', async () => {
      await open('android', inCairo);
      await read(magnetic(CAIRO));
      await act(async () => useSettings.setState({ keptInZone: 'Asia/Riyadh' }));
      expect(screen.queryByText(en.travel.short)).toBeNull();
      expect(facing()).toBeNull();
      expect(screen.getByText(fromCairo)).toBeTruthy();
      mockPhoneZone = 'Africa/Cairo';
      await act(async () => appState('active'));
      expect(facing()).toBeTruthy();
    });

    it('says from where for a city saved from afar, and asks nothing', async () => {
      for (const phoneTimeZone of ['Asia/Riyadh', undefined]) {
        await open('android', { ...inCairo, phoneTimeZone });
        await read(magnetic(CAIRO));
        expect(screen.queryByText(en.travel.short)).toBeNull();
        expect(facing()).toBeNull();
        expect(screen.getByText(fromCairo)).toBeTruthy();
        await screen.unmount();
      }
    });

    it("relies on the phone's own position where it is used instead", async () => {
      const inMakkah = { ...MAKKAH, phoneTimeZone: 'Asia/Riyadh' };
      mockPhoneZone = 'Africa/Cairo';
      await open('android', inMakkah);
      await locate(CAIRO.latitude, CAIRO.longitude, 10);
      await read(magnetic(CAIRO));
      expect(screen.getByText(en.travel.short)).toBeTruthy();
      expect(facing()).toBeTruthy();
    });
  });

  it('stops the sensors and forgets the reading when the tab is left', async () => {
    await open('android', CAIRO);
    await read(magnetic(CAIRO));
    expect(mockListeners.size).toBe(1);
    await setFocus(false);
    expect(mockListeners.size).toBe(0);
    expect(facing()).toBeNull();
    expect(pointer()).toBe(false);
    await setFocus(true);
    expect(mockListeners.size).toBe(1);
  });
});

describe('in and near Makkah', () => {
  // 2 km east of the Kaaba: the Qibla is west, not where it is from the city's point.
  const EAST = { latitude: KAABA.latitude, longitude: KAABA.longitude + 0.0193 };
  // 400 m east.
  const NEAR = { latitude: KAABA.latitude, longitude: KAABA.longitude + 0.00386 };

  it('gives no direction from the saved city, and asks for the position', async () => {
    readPermission.mockResolvedValue(ASKABLE);
    await open('android', MAKKAH);
    await read(magnetic(MAKKAH));
    expect(facing()).toBeNull();
    expect(dial()).toBeNull();
    expect(spoken()).toEqual([]);
    expect(watchPosition).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: en.qibla.allow }));
    await pass(0);
    expect(watchPosition).toHaveBeenCalledTimes(1);
  });

  it('takes the direction from where the phone is, and leaves the saved place alone', async () => {
    await open('android', MAKKAH);
    expect(screen.getByText(en.qibla.nearLocating)).toBeTruthy();
    expect(dial()).toBeNull();
    await locate(EAST.latitude, EAST.longitude, 15);
    await read(magnetic(EAST));
    expect(facing()).toBeTruthy();
    expect(screen.getByText('270°')).toBeTruthy();
    expect(screen.queryByText(en.qibla.nearLocating)).toBeNull();
    await read(magnetic(MAKKAH));
    expect(facing()).toBeNull();
    expect(useSettings.getState().location).toBe(MAKKAH);
  });

  it('never says facing from a position too rough for the distance', async () => {
    await open('android', MAKKAH);
    await locate(EAST.latitude, EAST.longitude, 200);
    await read(magnetic(EAST));
    expect(facing()).toBeNull();
    expect(screen.getByText(en.qibla.approximate)).toBeTruthy();
    expect(screen.getByText(en.qibla.maybeAhead)).toBeTruthy();
    expect(spoken()).toEqual([`${en.qibla.approximate}\n${en.qibla.maybeAhead}`]);
    await locate(EAST.latitude, EAST.longitude, 2000);
    expect(facing()).toBeNull();
  });

  it('gives a rough direction from Jeddah until the position is found', async () => {
    readPermission.mockResolvedValue(BLOCKED);
    await open('android', JEDDAH);
    await read(magnetic(JEDDAH));
    expect(facing()).toBeNull();
    expect(screen.getByText(en.qibla.nearBlocked)).toBeTruthy();
    expect(screen.getByText(en.qibla.approximate)).toBeTruthy();
    expect(screen.getByText(en.qibla.maybeAhead)).toBeTruthy();
  });

  it('says when no position comes, and tries again', async () => {
    await open('android', MAKKAH);
    await pass(POSITION_TIMEOUT_MS);
    expect(screen.getByText(en.qibla.nearFailed)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.startup.retry }));
    await pass(0);
    expect(removePosition).toHaveBeenCalledTimes(1);
    expect(watchPosition).toHaveBeenCalledTimes(2);
    expect(screen.getByText(en.qibla.nearLocating)).toBeTruthy();
    // A good position ends it, however late.
    await pass(POSITION_TIMEOUT_MS);
    await locate(EAST.latitude, EAST.longitude, 10);
    expect(screen.queryByText(en.qibla.nearFailed)).toBeNull();
    expect(dial()).toBeTruthy();
  });

  it('says at once when the position cannot be read', async () => {
    watchPosition.mockRejectedValue(new Error('location is off'));
    await open('android', MAKKAH);
    expect(screen.getByText(en.qibla.nearFailed)).toBeTruthy();
    expect(dial()).toBeNull();
  });

  it('stops relying on a position that is no longer renewed', async () => {
    await open('android', MAKKAH);
    await locate(EAST.latitude, EAST.longitude, 15);
    await read(magnetic(EAST));
    expect(facing()).toBeTruthy();
    // 2 km away, a minute's walk is what it takes.
    for (let s = 0; s < 60; s += 5) await pass(5000);
    expect(facing()).toBeNull();
    expect(screen.getByText(en.qibla.approximate)).toBeTruthy();
    expect(askPosition).not.toHaveBeenCalled();
  });

  it('stays sure of an iPhone lying still, by asking when iOS falls silent', async () => {
    const answer = () => ({ coords: { ...NEAR, accuracy: 8 }, timestamp: Date.now() });
    askPosition.mockImplementation(async () => answer());
    await open('ios', MAKKAH);
    await locate(NEAR.latitude, NEAR.longitude, 8);
    await read(magnetic(NEAR));
    for (let s = 0; s < 90; s += 5) {
      expect(facing()).toBeTruthy();
      await pass(5000);
    }
    // The position is lost: no answer comes any more.
    askPosition.mockRejectedValue(new Error('no position'));
    for (let s = 0; s < 20; s += 5) await pass(5000);
    expect(facing()).toBeNull();
  });

  it.each([
    ['ios', 1],
    ['android', 0],
  ] as const)('on %s says %i times itself that no position came', async (os, times) => {
    await open(os, MAKKAH);
    await pass(POSITION_TIMEOUT_MS);
    // Android reads the live region by itself.
    expect(screen.getByText(en.qibla.nearFailed).props.accessibilityLiveRegion).toBe('polite');
    expect(spoken().filter((text) => text === en.qibla.nearFailed)).toHaveLength(times);
  });

  it('forgets the position when the tab is left', async () => {
    await open('android', MAKKAH);
    await locate(EAST.latitude, EAST.longitude, 15);
    expect(dial()).toBeTruthy();
    await setFocus(false);
    expect(removePosition).toHaveBeenCalledTimes(1);
    expect(dial()).toBeNull();
  });

  it('passes over the old position that iOS gives first', async () => {
    await open('ios', MAKKAH);
    await locate(EAST.latitude, EAST.longitude, 5, 3_600_000);
    expect(dial()).toBeNull();
    await locate(EAST.latitude, EAST.longitude, 5);
    expect(dial()).toBeTruthy();
  });
});

describe('on an iPhone', () => {
  it('asks for location access without saying "Allow", then starts', async () => {
    readPermission.mockResolvedValue(ASKABLE);
    await open('ios', CAIRO);
    expect(screen.getByText(en.qibla.askBody)).toBeTruthy();
    expect(screen.queryByText(en.qibla.allow)).toBeNull();
    expect(pointer()).toBe(false);
    expect(watchHeading).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: en.onboarding.continue }));
    await pass(0);
    await read(magnetic(CAIRO));
    expect(facing()).toBeTruthy();
    expect(screen.queryByText(en.qibla.askBody)).toBeNull();
  });

  it('looks at the permission again after the system settings', async () => {
    readPermission.mockResolvedValue(BLOCKED);
    await open('ios', CAIRO);
    expect(screen.getByText(en.qibla.blockedBody)).toBeTruthy();
    readPermission.mockResolvedValue(GRANTED);
    await act(async () => {
      appState('background');
      appState('active');
    });
    await pass(0);
    expect(screen.queryByText(en.qibla.blockedBody)).toBeNull();
    expect(watchHeading).toHaveBeenCalledTimes(1);
  });

  it('does not say facing when the heading may be 35 degrees off', async () => {
    await open('ios', CAIRO);
    await read(magnetic(CAIRO), 2);
    expect(facing()).toBeNull();
    expect(calibrate()).toBeTruthy();
    await read(magnetic(CAIRO), 3);
    expect(facing()).toBeTruthy();
  });

  it('starts again by itself after a magnetic disturbance', async () => {
    await open('ios', CAIRO);
    await read(magnetic(CAIRO));
    await act(async () => watchHeading.mock.lastCall[1]('disturbed'));
    expect(facing()).toBeNull();
    expect(pointer()).toBe(false);
    expect(removeHeading).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/The compass is not moving/)).toBeTruthy();
    await pass(RESTART_MS);
    expect(watchHeading).toHaveBeenCalledTimes(2);
    await read(magnetic(CAIRO));
    expect(facing()).toBeTruthy();
  });

  it('starts again on coming back to the app, and not once the tab is left', async () => {
    await open('ios', CAIRO);
    await act(async () => watchHeading.mock.lastCall[1]('disturbed'));
    await act(async () => {
      appState('background');
      appState('active');
    });
    await pass(0);
    expect(watchHeading).toHaveBeenCalledTimes(2);
    await act(async () => watchHeading.mock.lastCall[1]('disturbed'));
    await setFocus(false);
    await pass(RESTART_MS * 3);
    expect(watchHeading).toHaveBeenCalledTimes(2);
  });

  it('stops a compass that started after the tab was left', async () => {
    let started: (subscription: { remove: () => void }) => void = () => {};
    watchHeading.mockReturnValue(new Promise((resolve) => (started = resolve)));
    await open('ios', CAIRO);
    await setFocus(false);
    expect(removeHeading).not.toHaveBeenCalled();
    await act(async () => started({ remove: removeHeading }));
    expect(removeHeading).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['the system', 'iPadOS', 'iPhone'],
    ['the device', 'iOS', 'iPad'],
  ])('gives only the bearing on an iPad, known by the name of %s', async (_, system, device) => {
    jest
      .spyOn(Platform, 'constants', 'get')
      .mockReturnValue({ systemName: system } as typeof Platform.constants);
    mockDeviceName = device;
    await open('ios', CAIRO);
    expect(screen.getByText(/The compass cannot follow this device/)).toBeTruthy();
    expect(watchHeading).not.toHaveBeenCalled();
    expect(readPermission).not.toHaveBeenCalled();
    expect(pointer()).toBe(false);
  });
});
