import { requireOptionalNativeModule } from 'expo';

type WerdWidgetsModule = {
  /** Stores what the widgets show (a JSON WidgetSnapshot, or null to clear) and redraws them. */
  setSnapshot(json: string | null): void;
  /** Asks the launcher to place the prayer widget. False where it cannot. */
  requestPinPrayerWidget(): boolean;
};

/** Null where the native module is missing: iOS for now, Expo Go and tests. */
export const WerdWidgets = requireOptionalNativeModule<WerdWidgetsModule>('WerdWidgets');
