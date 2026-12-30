import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AndroidImportance } from 'expo-notifications/build/NotificationChannelManager.types';
import { AccessibilityInfo, Alert, AppState, Linking, type AppStateStatus } from 'react-native';

import PrayerScreen from '@/app/(tabs)/prayer';
import SettingsScreen from '@/app/(tabs)/settings';
import NotificationSettings from '@/app/notification-settings';
import NotificationSound from '@/app/notification-sound';
import NotificationsStep from '@/app/onboarding/notifications';
import { migrate } from '@/db/migrations';
import { DEFAULT_NOTIFICATIONS } from '@/features/notifications/domain/preferences';
import { channelOf, type AlertSound } from '@/features/notifications/domain/sounds';
import { useNotificationSync } from '@/features/notifications/use-notification-sync';
import { readyI18n } from '@/i18n';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';
import { attachDatabase, useSettings } from '@/state/settings-store';
import { DEFAULT_SETTINGS, type UserLocation } from '@/state/settings-types';

import type { PickResult } from '../../modules/werd-sounds';
import { calls, newPhone, phone } from '../helpers/fake-phone';
import { memoryDatabase } from '../helpers/node-sqlite';

jest.mock(
  'expo-notifications',
  () => jest.requireActual('../helpers/fake-phone').notificationsMock,
);
jest.mock(
  '../../modules/werd-sounds',
  () => jest.requireActual('../helpers/fake-phone').soundsMock,
);
// The phone of these tests has Android 12 or later.
jest.mock('@/features/notifications/platform', () => ({
  ...jest.requireActual('@/features/notifications/platform'),
  STOPS_UNUSED_APPS: true,
}));
jest.mock('@/features/notifications/background-task', () => ({ registerTopUp: async () => {} }));
const mockPush = jest.fn();
let mockParams: { prayer?: string } = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: () => {} }),
  useIsFocused: () => true,
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const RIYADH: UserLocation = {
  latitude: 24.7,
  longitude: 46.7,
  timeZone: 'Asia/Riyadh',
  cityId: null,
  countryCode: 'SA',
  displayName: 'Somewhere',
  displayNameAr: null,
  source: 'manual',
};
/** Werd's copy of the user's own file, and the way the phone's list writes the same row. */
const AZAN: AlertSound = {
  kind: 'file',
  uri: 'content://media/external_primary/audio/media/26?title=Azan&canonical=1',
  name: 'Azan',
};
const IN_LIST = 'content://media/external/audio/media/26?title=Azan&canonical=1';
const CHIME: AlertSound = {
  kind: 'phone',
  uri: 'content://media/internal/audio/media/31',
  name: 'Chime',
};
const n = en.notifications;

const db = memoryDatabase();
let listeners: Set<(state: AppStateStatus) => void>;
let announce: jest.SpyInstance;
let alert: jest.SpyInstance;

beforeAll(async () => {
  await migrate(db);
  attachDatabase(db);
  await readyI18n('en');
});

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-03-10T10:00:00Z') });
  newPhone();
  mockPush.mockClear();
  mockParams = {};
  listeners = new Set();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    listeners.add(listener as (state: AppStateStatus) => void);
    return { remove: () => void listeners.delete(listener as never) } as never;
  });
  jest.mocked(AccessibilityInfo.announceForAccessibility).mockClear();
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  useSettings.setState({
    ...DEFAULT_SETTINGS,
    language: 'en',
    onboarded: true,
    location: RIYADH,
    calculation: null,
    notifications: { ...DEFAULT_NOTIFICATIONS, enabled: true },
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// Whole screens and a plan of many days, on a computer that may be busy.
jest.setTimeout(60_000);

const flush = () => act(async () => void (await jest.advanceTimersByTimeAsync(1000)));
/** Saves and syncs run one after another, and each takes its time. */
const until = async (done: () => boolean) => {
  for (let i = 0; i < 50 && !done(); i++) await flush();
};
const prefer = (change: Partial<typeof DEFAULT_NOTIFICATIONS>) =>
  useSettings.setState({ notifications: { ...DEFAULT_NOTIFICATIONS, enabled: true, ...change } });
const saved = () => useSettings.getState().notifications;

/** The app's root keeps the plan up to date beside whatever screen is open. */
function Root({ children }: { children: React.ReactNode }) {
  useNotificationSync();
  return children;
}
async function open(...screens: React.ReactNode[]) {
  await render(<Root>{screens}</Root>);
  await flush();
}
async function comeBack(state: AppStateStatus = 'active') {
  await act(async () => listeners.forEach((l) => l(state)));
  await flush();
}
async function press(name: string | RegExp, role = 'button') {
  await fireEvent.press(screen.getByRole(role as 'button', { name }));
  await flush();
}
const settings = <NotificationSettings key="settings" />;
const sound = <NotificationSound key="sound" />;
const settingsTab = <SettingsScreen key="settings-tab" />;
const prayerTab = <PrayerScreen key="prayer-tab" />;

describe('the state of the alerts', () => {
  it.each([
    [n.turnedOn, () => {}],
    [n.turnedOff, () => prefer({ enabled: false })],
    [n.permissionOff, () => (phone.permission = { granted: false, canAskAgain: false })],
    [n.permissionOff, () => (phone.permission = { granted: false, canAskAgain: true })],
    [n.someLimited, () => phone.channels.set('prayers', AndroidImportance.NONE)],
    [n.someLimited, () => phone.channels.set('prayers', AndroidImportance.LOW)],
    [n.someLimited, () => phone.muted.add('prayers')],
    // Silent by the user's own choice in Werd.
    [n.turnedOn, () => prefer({ prayerSound: { kind: 'silent' } })],
  ])('is "%s" on both tabs', async (text, given) => {
    given();
    await open(settingsTab, prayerTab);
    expect(screen.getAllByText(text)).toHaveLength(2);
  });

  it('names the missing location on the settings tab', async () => {
    useSettings.setState({ location: null });
    await open(settingsTab);
    expect(screen.getByText(n.needsLocation)).toBeTruthy();
    expect(screen.queryByText(n.turnedOn)).toBeNull();
  });

  it('claims nothing until the phone was read', async () => {
    let answer!: () => void;
    const answered = new Promise<void>((resolve) => (answer = resolve));
    calls.permission.mockImplementation(async () => {
      await answered;
      return phone.permission;
    });
    await open(settingsTab, settings, sound);
    for (const text of [n.turnedOn, n.permissionOn, n.permissionOff]) {
      expect(screen.queryByText(text)).toBeNull();
    }
    // The first sync waits for the answer too, and the later ones for that sync.
    answer();
    await flush();
    expect(screen.getByText(n.turnedOn)).toBeTruthy();
  });

  it('is read once for all screens on each return', async () => {
    await open(settingsTab, prayerTab, sound);
    const before = Object.values(calls).map((call) => call.mock.calls.length);
    await comeBack();
    const reads = Object.fromEntries(
      Object.entries(calls).map(([name, call], i) => [name, call.mock.calls.length - before[i]!]),
    );
    // One for the sync and one for the screens; the plan is read by the sync alone.
    expect(reads).toMatchObject({ permission: 2, exact: 2, scheduled: 1 });
  });

  it('needs no plan to say what is allowed', async () => {
    calls.scheduled.mockRejectedValue(new Error('unreadable'));
    await open(settings);
    expect(screen.getByText(n.permissionOn)).toBeTruthy();
    expect(screen.getByText(n.exactOn)).toBeTruthy();
    expect(screen.queryByText(/^Scheduled/)).toBeNull();
  });
});

describe('without a location', () => {
  beforeEach(() => useSettings.setState({ location: null }));

  it.each([
    ['the notification settings', settings],
    ['onboarding', <NotificationsStep key="step" />],
  ])('%s say what is missing and lead to it', async (_, view) => {
    await open(view);
    expect(phone.scheduled.size).toBe(0);
    expect(screen.getByText(n.startWithLocation)).toBeTruthy();
    await press(en.location.chooseCity);
    expect(mockPush).toHaveBeenCalledWith('/location-search');
    await act(async () => useSettings.setState({ location: RIYADH }));
    expect(screen.queryByText(n.startWithLocation)).toBeNull();
  });
});

describe('a category turned down in the phone', () => {
  it('is named, with the way to its settings', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    phone.channels.set('prayers', AndroidImportance.NONE);
    await open(settings);
    expect(screen.getByText(/"Prayer times" is off/)).toBeTruthy();
    await press(en.onboarding.openSystemSettings);
    expect(openSettings).toHaveBeenCalledTimes(1);
    phone.channels.set('prayers', AndroidImportance.LOW);
    await comeBack();
    expect(screen.getByText(/"Prayer times" is silent/)).toBeTruthy();
    phone.channels.set('prayers', AndroidImportance.HIGH);
    await comeBack();
    expect(screen.queryByText(/"Prayer times"/)).toBeNull();
  });

  it('makes the test say why nothing shows', async () => {
    phone.channels.set('prayers', AndroidImportance.NONE);
    await open(settings);
    await press(n.test);
    expect(phone.shown).toEqual([]);
    expect(screen.getByText(n.testHidden)).toBeTruthy();
    expect(announce).toHaveBeenCalledWith(n.testHidden);
  });

  it('is named on the sound screen when the sound plays in it', async () => {
    phone.files.add('26');
    prefer({ prayerSound: AZAN });
    phone.channels.set(channelOf(AZAN), AndroidImportance.NONE);
    phone.channels.set('prayers', AndroidImportance.HIGH);
    await open(sound);
    expect(screen.getByText(/"Prayer times: Azan" is off/)).toBeTruthy();
  });
});

describe('turning on, when the phone blocks it', () => {
  const BLOCKED = { granted: false, canAskAgain: false };
  beforeEach(() => {
    prefer({ enabled: false });
    phone.permission = phone.answer = BLOCKED;
  });
  const allowInSettings = async (minutesLater: number) => {
    jest.setSystemTime(Date.now() + minutesLater * 60_000);
    phone.permission = { granted: true, canAskAgain: true };
    await comeBack();
  };

  it('is finished by allowing it in the settings', async () => {
    await open(settings);
    await press(n.master, 'switch');
    expect(saved().enabled).toBe(false);
    await comeBack();
    expect(saved().enabled).toBe(false);
    await allowInSettings(1);
    expect(saved().enabled).toBe(true);
  });

  it('is not finished for someone who did not ask', async () => {
    await open(settings);
    await allowInSettings(1);
    expect(saved().enabled).toBe(false);
  });

  it('is not finished long after', async () => {
    await open(settings);
    await press(n.master, 'switch');
    await allowInSettings(11);
    expect(saved().enabled).toBe(false);
    // Nor by a later return.
    await comeBack();
    expect(saved().enabled).toBe(false);
  });

  it('is not finished after turning the switch off', async () => {
    prefer({ enabled: true });
    await open(settings);
    await press(en.onboarding.openSystemSettings);
    await act(async () => useSettings.setState({ notifications: DEFAULT_NOTIFICATIONS }));
    await press(n.master, 'switch');
    await act(async () => prefer({ enabled: true }));
    await press(n.master, 'switch');
    expect(saved().enabled).toBe(false);
    await allowInSettings(1);
    expect(saved().enabled).toBe(false);
  });

  it('is not finished after "Not now" in onboarding', async () => {
    await open(<NotificationsStep key="step" />);
    await press(n.turnOn);
    await press(n.notNow);
    await allowInSettings(1);
    expect(saved().enabled).toBe(false);
  });

  it('says so when the last step cannot be saved', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await open(settings);
    await press(n.master, 'switch');
    const save = jest.spyOn(db, 'runAsync').mockRejectedValue(new Error('full'));
    await allowInSettings(1);
    save.mockRestore();
    expect(alert.mock.calls.map((call) => call[1])).toEqual([en.common.saveFailed]);
    expect(saved().enabled).toBe(false);
  });
});

describe('a failure', () => {
  it.each([
    [n.test, () => calls.channels.mockRejectedValue(new Error('no'))],
    [n.openBattery, () => {}],
    [n.openAppPage, () => {}],
  ])('of "%s" is shown right after its button, and read out each time', async (name, given) => {
    jest.spyOn(Linking, 'openSettings').mockRejectedValue(new Error('no'));
    jest.spyOn(Linking, 'sendIntent').mockRejectedValue(new Error('no'));
    await open(settings);
    given();
    await press(name);
    await press(name);
    expect(announce.mock.calls).toEqual([[n.actionFailed], [n.actionFailed]]);
    const texts = screen.container
      .queryAll((node) => typeof node.children[0] === 'string')
      .map((node) => node.children[0]);
    expect(texts.filter((text) => text === n.actionFailed)).toHaveLength(1);
    expect(texts[texts.indexOf(name) + 1]).toBe(n.actionFailed);
  });
});

it.each([
  [30, false],
  [31, true],
])('on Android API %s, that unused apps are stopped is %s', (version, stops) => {
  jest.isolateModules(() => {
    const { Platform } = jest.requireActual('react-native');
    expect(Platform.OS).toBe('android');
    jest.spyOn(Platform, 'Version', 'get').mockReturnValue(version);
    const platform = jest.requireActual('@/features/notifications/platform');
    expect(platform.STOPS_UNUSED_APPS).toBe(stops);
  });
});

it('says that only a screen lock keeps alerts away after a restart', async () => {
  await open(settings);
  expect(screen.getByText(/screen lock \(PIN, pattern or password\), none arrives/)).toBeTruthy();
  expect(ar.notifications.reliabilityBody).toMatch(/قفل شاشة \(رمز أو نقش أو كلمة مرور\)/);
});

it('steps a clock time past midnight and back', async () => {
  const sleep = { enabled: true, mode: 'clock', offsetMinutes: 60, clockMinutes: 23 * 60 } as const;
  prefer({ reminders: { ...DEFAULT_NOTIFICATIONS.reminders, sleep } });
  await open(settings);
  const button = (glyph: string) => screen.getAllByText(glyph).at(-1)!;
  for (let i = 0; i < 6; i++) await fireEvent.press(button('+'));
  const sleepAlert = (day: number) =>
    phone.scheduled.get(`reminder:sleep:2026-03-${day}`)?.trigger.date?.toISOString();
  await until(() => sleepAlert(11) === '2026-03-10T21:30:00.000Z');
  expect(saved().reminders.sleep.clockMinutes).toBe(30);
  // Tonight's comes next, half an hour after midnight in the place's own time.
  expect(sleepAlert(10)).toBeUndefined();
  expect(sleepAlert(11)).toBe('2026-03-10T21:30:00.000Z');
  for (let i = 0; i < 6; i++) await fireEvent.press(button('−'));
  await until(() => sleepAlert(10) === '2026-03-10T20:00:00.000Z');
  expect(saved().reminders.sleep.clockMinutes).toBe(23 * 60);
  expect(sleepAlert(10)).toBe('2026-03-10T20:00:00.000Z');
  expect(sleepAlert(11)).toBe('2026-03-11T20:00:00.000Z');
});

describe('the sound', () => {
  /** A row's name goes on with the chosen sound. */
  const row = (label: string) => new RegExp(`^${label}`);
  const pickInList = (uri: string, name = 'Azan') =>
    calls.pickPhoneSound.mockResolvedValueOnce({ kind: 'phone', uri, name });
  const copying = (copy: Promise<PickResult>) => {
    calls.pickSoundFile.mockResolvedValueOnce('content://documents/1');
    calls.copySoundFile.mockReturnValueOnce(copy);
  };
  const azanIsChosen = () => {
    phone.files.add('26').add('31');
    prefer({ prayerSound: AZAN });
  };

  it('of the settings screen test is the chosen one', async () => {
    azanIsChosen();
    await open(settings);
    await press(n.test);
    expect(phone.shown[0]!.trigger.channelId).toBe(channelOf(AZAN));
  });

  it.each([IN_LIST, IN_LIST.split('?')[0]!, AZAN.uri])(
    "stays the user's own file when the phone's list gives it as %s",
    async (uri) => {
      azanIsChosen();
      await open(sound);
      pickInList(uri);
      await press(row(n.sounds.phone), 'radio');
      expect(saved().prayerSound).toEqual(AZAN);
      expect(phone.files.has('26')).toBe(true);
      expect(alert).not.toHaveBeenCalled();
    },
  );

  it('of one prayer can be the file chosen for all', async () => {
    azanIsChosen();
    mockParams = { prayer: 'fajr' };
    await open(sound);
    pickInList(IN_LIST);
    await press(row(n.sounds.phone), 'radio');
    expect(saved().prayers.fajr.sound).toEqual(AZAN);
  });

  it('is deleted only once no alert has it any more', async () => {
    azanIsChosen();
    await open(sound);
    const withAzan = () =>
      [...phone.scheduled.values()].filter((s) => s.trigger.channelId === channelOf(AZAN)).length;
    expect(withAzan()).toBeGreaterThan(100);
    const left: number[] = [];
    calls.deleteSoundFile.mockImplementationOnce(async () => {
      left.push(withAzan());
      phone.files.delete('26');
    });
    await press(n.sounds.silent, 'radio');
    expect(left).toEqual([0]);
    expect(phone.files.has('26')).toBe(false);
  });

  it.each([
    ['its own row', AZAN, true, IN_LIST],
    ['the default for a file that is gone', AZAN, false, 'default'],
    ['the default for a sound that is gone', CHIME, false, 'default'],
    ['its own row', CHIME, true, CHIME.uri],
    ['nothing for silence', { kind: 'silent' } as AlertSound, true, null],
    ['the default', { kind: 'default' } as AlertSound, true, 'default'],
  ])("opens the phone's list on %s", async (_, chosen, there, marked) => {
    if (there) phone.files.add('26').add('31');
    prefer({ prayerSound: chosen });
    await open(sound);
    await press(row(n.sounds.phone), 'radio');
    expect(calls.pickPhoneSound).toHaveBeenCalledWith(n.prayerSound, marked);
    // Cancelled, or closed with nothing marked.
    expect(saved().prayerSound).toEqual(chosen);
  });

  it('cannot be changed while a file is copied, on this screen or another', async () => {
    let finish!: (result: PickResult) => void;
    copying(new Promise((resolve) => (finish = resolve)));
    await open(sound);
    await press(row(n.sounds.file), 'radio');
    expect(screen.getByText(n.sounds.copying)).toBeTruthy();
    await screen.unmount();
    await open(sound);
    expect(screen.getByText(n.sounds.copying)).toBeTruthy();
    for (const row of screen.getAllByRole('radio')) {
      expect(row.props.accessibilityState).toMatchObject({ disabled: true });
    }
    await fireEvent.press(screen.getByRole('radio', { name: n.sounds.silent }));
    await flush();
    expect(saved().prayerSound.kind).toBe('default');
    phone.files.add('26');
    await act(async () => finish({ ...AZAN, name: 'Azan' } as PickResult));
    await flush();
    expect(saved().prayerSound).toEqual(AZAN);
    expect(screen.queryByText(n.sounds.copying)).toBeNull();
    await press(n.sounds.silent, 'radio');
    expect(saved().prayerSound.kind).toBe('silent');
  });

  it('stays as it was when the copy fails', async () => {
    azanIsChosen();
    await open(sound);
    copying(Promise.reject(new Error('unreadable')));
    await press(row(n.sounds.file), 'radio');
    expect(alert.mock.calls.map((call) => call[1])).toEqual([n.sounds.failed]);
    expect(saved().prayerSound).toEqual(AZAN);
    expect(phone.files.has('26')).toBe(true);
  });

  it('copied again from the same file replaces the first copy', async () => {
    azanIsChosen();
    await open(sound);
    phone.files.add('27');
    const again = { ...AZAN, uri: AZAN.uri.replace('26', '27') };
    copying(Promise.resolve(again as PickResult));
    await press(row(n.sounds.file), 'radio');
    expect(saved().prayerSound).toEqual(again);
    expect([...phone.files]).toEqual(['31', '27']);
  });

  it('that nobody answers for leaves the rows free, once the user is back', async () => {
    azanIsChosen();
    await open(sound);
    let late!: (source: string) => void;
    calls.pickSoundFile.mockReturnValueOnce(new Promise((resolve) => (late = resolve)));
    await press(row(n.sounds.file), 'radio');
    // The user is browsing: nothing is copied yet. A second tap opens no second picker.
    expect(screen.queryByText(n.sounds.copying)).toBeNull();
    await press(row(n.sounds.file), 'radio');
    expect(calls.pickSoundFile).toHaveBeenCalledTimes(1);

    await comeBack('background');
    await comeBack();
    expect(screen.getByRole('radio', { name: n.sounds.silent })).toBeEnabled();
    pickInList(CHIME.uri, CHIME.name);
    await press(row(n.sounds.phone), 'radio');
    expect(saved().prayerSound).toEqual(CHIME);
    // The one before it no longer counts.
    await act(async () => late('content://documents/1'));
    await flush();
    expect(calls.copySoundFile).not.toHaveBeenCalled();
    expect(saved().prayerSound).toEqual(CHIME);
  });

  it('of a list that is closed again leaves an earlier choice alone', async () => {
    azanIsChosen();
    await open(sound);
    await press(row(n.sounds.phone), 'radio');
    expect(saved().prayerSound).toEqual(AZAN);
    expect(alert).not.toHaveBeenCalled();
  });

  it('can be chosen again after a copy that hangs is stopped, and what it brings is deleted', async () => {
    let finish!: (result: PickResult) => void;
    copying(new Promise((resolve) => (finish = resolve)));
    await open(sound);
    await press(row(n.sounds.file), 'radio');
    await press(n.sounds.stopCopying);
    expect(screen.queryByText(n.sounds.copying)).toBeNull();
    await press(n.sounds.silent, 'radio');
    expect(saved().prayerSound.kind).toBe('silent');

    // Another copy is running when the first one ends.
    copying(new Promise(() => {}));
    await press(row(n.sounds.file), 'radio');
    phone.files.add('26');
    await act(async () => finish(AZAN as PickResult));
    await flush();
    expect(saved().prayerSound.kind).toBe('silent');
    expect(phone.files.has('26')).toBe(false);
    expect(screen.getByText(n.sounds.copying)).toBeTruthy();
    await press(n.sounds.stopCopying);
  });

  it('chosen last wins over one that is still being checked', async () => {
    phone.files.add('31');
    await open(sound);
    let there!: () => void;
    const checked = new Promise<void>((resolve) => (there = resolve));
    const setChannel = jest
      .spyOn(jest.requireActual('../helpers/fake-phone').soundsMock.WerdSounds, 'setChannel')
      .mockImplementationOnce(async () => {
        await checked;
        return true;
      });
    pickInList(CHIME.uri, CHIME.name);
    await press(row(n.sounds.phone), 'radio');
    expect(setChannel).toHaveBeenCalled();
    await press(n.sounds.silent, 'radio');
    await act(async () => there());
    await flush();
    expect(saved().prayerSound.kind).toBe('silent');
  });
});
