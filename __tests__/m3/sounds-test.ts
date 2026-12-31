/**
 * @jest-environment node
 */
import {
  DEFAULT_NOTIFICATIONS,
  normalizePreferences,
  type NotificationPreferences,
} from '@/features/notifications/domain/preferences';
import {
  channelOf,
  chosenSound,
  DEFAULT_SOUND,
  droppedFiles,
  isPrayerChannel,
  ownFile,
  playedSound,
  readSound,
  soundsIn,
  type AlertSound,
} from '@/features/notifications/domain/sounds';

const CHIME: AlertSound = {
  kind: 'phone',
  uri: 'content://media/internal/audio/media/31',
  name: 'Chime',
};
const AZAN: AlertSound = {
  kind: 'file',
  uri: 'content://media/external_primary/audio/media/26',
  name: 'Azan',
};
const FAJR_AZAN: AlertSound = { ...AZAN, uri: AZAN.uri.replace('26', '27'), name: 'Fajr azan' };
const SILENT: AlertSound = { kind: 'silent' };

function prefs(change: (p: NotificationPreferences) => void): NotificationPreferences {
  const p = structuredClone(DEFAULT_NOTIFICATIONS);
  change(p);
  return p;
}

describe('the sound of an alert', () => {
  it("is the phone's default until one is chosen", () => {
    expect(playedSound(DEFAULT_NOTIFICATIONS, 'fajr')).toEqual(DEFAULT_SOUND);
  });

  it('is the one for all prayers, unless the prayer has its own', () => {
    const p = prefs((x) => {
      x.prayerSound = AZAN;
      x.prayers.fajr.sound = FAJR_AZAN;
      x.prayers.asr.sound = DEFAULT_SOUND;
    });
    expect(playedSound(p, 'dhuhr')).toEqual(AZAN);
    expect(playedSound(p, 'fajr')).toEqual(FAJR_AZAN);
    expect(playedSound(p, 'asr')).toEqual(DEFAULT_SOUND);
  });

  it('for sunrise does not follow the prayers', () => {
    const p = prefs((x) => (x.prayerSound = AZAN));
    expect(playedSound(p, 'sunrise')).toEqual(DEFAULT_SOUND);
    p.prayers.sunrise.sound = CHIME;
    expect(playedSound(p, 'sunrise')).toEqual(CHIME);
  });

  it.each([-5, 5])("is the phone's default for an own file moved by %d minutes", (offset) => {
    const p = prefs((x) => {
      x.prayerSound = AZAN;
      x.prayers.fajr.offsetMinutes = offset;
      x.prayers.isha = { enabled: true, offsetMinutes: offset, sound: FAJR_AZAN };
    });
    expect(playedSound(p, 'fajr')).toEqual(DEFAULT_SOUND);
    expect(playedSound(p, 'isha')).toEqual(DEFAULT_SOUND);
    expect(playedSound(p, 'dhuhr')).toEqual(AZAN);
    // The choice itself is kept, for when the alert is moved back.
    expect(chosenSound(p, 'fajr')).toEqual(AZAN);
  });

  it.each([CHIME, SILENT])('stays the same for a moved alert with $kind', (sound) => {
    const p = prefs((x) => {
      x.prayerSound = sound;
      x.prayers.fajr.offsetMinutes = -15;
    });
    expect(playedSound(p, 'fajr')).toEqual(sound);
  });
});

describe('channelOf', () => {
  it("keeps today's channel for the phone's default", () => {
    expect(channelOf(DEFAULT_SOUND)).toBe('prayers');
  });

  // Fixed values: a different ID after an update would drop what the user set on the channel.
  it('gives each sound a channel of its own, the same every time', () => {
    expect(channelOf(SILENT)).toBe('prayers-silent');
    expect(channelOf(CHIME)).toBe('prayers-dde04fd9');
    expect(channelOf(AZAN)).toBe('prayers-623076b0');
    expect(channelOf(FAJR_AZAN)).not.toBe(channelOf(AZAN));
    expect(channelOf({ ...AZAN, name: 'Renamed' })).toBe(channelOf(AZAN));
  });

  it('is always a prayer channel', () => {
    for (const sound of [DEFAULT_SOUND, SILENT, CHIME, AZAN]) {
      expect(isPrayerChannel(channelOf(sound))).toBe(true);
    }
    expect(isPrayerChannel('reminders')).toBe(false);
    expect(isPrayerChannel('azan-makkah-full-v1')).toBe(false);
  });
});

describe('sounds in the preferences', () => {
  it('lists each chosen sound once, without the default', () => {
    const p = prefs((x) => {
      x.prayerSound = AZAN;
      x.prayers.fajr.sound = AZAN;
      x.prayers.asr.sound = SILENT;
      x.prayers.isha.sound = DEFAULT_SOUND;
    });
    expect(soundsIn(p)).toEqual([AZAN, SILENT]);
    expect(soundsIn(DEFAULT_NOTIFICATIONS)).toEqual([]);
  });

  it('drops a file only once nothing uses it', () => {
    const both = prefs((x) => {
      x.prayerSound = AZAN;
      x.prayers.fajr.sound = AZAN;
    });
    const one = prefs((x) => (x.prayers.fajr.sound = AZAN));
    const none = prefs((x) => (x.prayerSound = CHIME));
    expect(droppedFiles(both, one)).toEqual([]);
    expect(droppedFiles(one, none)).toEqual([AZAN.uri]);
    // The phone's own sounds are not Werd's to delete.
    expect(droppedFiles(none, both)).toEqual([]);
  });
});

describe("the user's own file in the phone's list of sounds", () => {
  const p = prefs((x) => (x.prayers.fajr.sound = AZAN));
  const listed = (uri: string): AlertSound => ({ kind: 'phone', uri, name: 'Azan' });
  const row = 'content://media/external/audio/media/26';

  it.each([AZAN.uri, row, `${row}?title=Azan&canonical=1`])('is known by %s', (uri) => {
    expect(ownFile(listed(uri), p)).toBe(AZAN);
    // However it is saved, the file is still in use.
    const after = prefs((x) => (x.prayerSound = listed(uri)));
    expect(droppedFiles(p, after)).toEqual([]);
  });

  it('is another file under the same number when the titles differ', () => {
    const own: AlertSound = { ...AZAN, uri: `${AZAN.uri}?title=My%20azan&canonical=1` };
    const chosen = prefs((x) => (x.prayerSound = own));
    const bell = listed(`${row}?title=Bell&canonical=1`);
    expect(ownFile(bell, chosen)).toBeNull();
    expect(
      droppedFiles(
        chosen,
        prefs((x) => (x.prayerSound = bell)),
      ),
    ).toEqual([own.uri]);
    for (const title of ['My%20azan', 'My azan']) {
      expect(ownFile(listed(`${row}?title=${title}&canonical=1`), chosen)).toBe(own);
    }
  });

  it.each([
    `${row}7`,
    'content://media/internal/audio/media/26',
    'content://media/1234-5678/audio/media/26',
  ])('is not %s', (uri) => {
    expect(ownFile(listed(uri), p)).toBeNull();
    const after = prefs((x) => (x.prayerSound = listed(uri)));
    expect(droppedFiles(p, after)).toEqual([AZAN.uri]);
  });
});

describe('saved sounds', () => {
  it('reads preferences saved before sounds could be chosen as the default', () => {
    const { prayerSound: _, ...old } = DEFAULT_NOTIFICATIONS;
    expect(normalizePreferences(old)).toEqual(DEFAULT_NOTIFICATIONS);
  });

  it('keeps chosen sounds', () => {
    const p = prefs((x) => {
      x.prayerSound = AZAN;
      x.prayers.fajr.sound = SILENT;
      x.prayers.isha.sound = CHIME;
    });
    expect(normalizePreferences(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });

  it.each([null, 'silent', { kind: 'azan' }, { kind: 'file' }, { kind: 'phone', uri: '' }])(
    'reads damaged sound %j as not chosen',
    (value) => {
      expect(readSound(value)).toBeNull();
      const p = normalizePreferences({ prayerSound: value, prayers: { fajr: { sound: value } } });
      expect(p).toEqual(DEFAULT_NOTIFICATIONS);
    },
  );
});
