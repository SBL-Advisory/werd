import { requireOptionalNativeModule } from 'expo';

/** What a picker came back with. `cancelled` changes nothing. */
export type PickResult =
  | { kind: 'cancelled' | 'default' | 'silent' | 'notAudio' | 'tooLarge' }
  | { kind: 'phone' | 'file'; uri: string; name: string | null };

type WerdSoundsModule = {
  /** Whether alerts can have a sound of their own (Android 8 and later). */
  canChoose: boolean;
  /** Whether the user's own files can be used (Android 10 and later). */
  canUseFiles: boolean;
  /** The phone's list of notification sounds. `current` is a URI, `default`, or null for silent. */
  pickPhoneSound(title: string, current: string | null): Promise<PickResult>;
  /** Asks for an audio file, and copies it to the phone's shared Notifications folder. */
  pickSoundFile(): Promise<PickResult>;
  /** Creates or renames the channel of a sound (null for silence). False when the sound cannot be used. */
  setChannel(id: string, name: string, sound: string | null): Promise<boolean>;
  soundExists(uri: string): Promise<boolean>;
  /** Deletes a copy made by `pickSoundFile`. */
  deleteSoundFile(uri: string): Promise<void>;
};

/** Null where the native module is missing: iOS, Expo Go and tests. */
export const WerdSounds = requireOptionalNativeModule<WerdSoundsModule>('WerdSounds');
