import { requireOptionalNativeModule } from 'expo';

/** What a picker came back with. `cancelled` changes nothing. */
export type PickResult =
  | { kind: 'cancelled' | 'default' | 'notAudio' | 'tooLarge' }
  | { kind: 'phone' | 'file'; uri: string; name: string | null };

type WerdSoundsModule = {
  /** Whether alerts can have a sound of their own (Android 8 and later). */
  canChoose: boolean;
  /** Whether the user's own files can be used (Android 10 and later). */
  canUseFiles: boolean;
  /** The phone's list of notification sounds. `current`, which it opens on, is a URI, `default`, or null for none. */
  pickPhoneSound(title: string, current: string | null): Promise<PickResult>;
  /** Asks for an audio file. Null when none was picked. */
  pickSoundFile(): Promise<string | null>;
  /** Copies a picked file to the phone's shared Notifications folder. */
  copySoundFile(source: string): Promise<PickResult>;
  /** Creates or renames the channel of a sound (null for silence). False when the sound cannot be used. */
  setChannel(id: string, name: string, sound: string | null): Promise<boolean>;
  soundExists(uri: string): Promise<boolean>;
  /** Deletes a copy made by `copySoundFile`. */
  deleteSoundFile(uri: string): Promise<void>;
};

/** Null where the native module is missing: iOS, Expo Go and tests. */
export const WerdSounds = requireOptionalNativeModule<WerdSoundsModule>('WerdSounds');
