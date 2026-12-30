import { requireOptionalNativeModule } from 'expo';

/** The widgets the app can ask the launcher to place. */
export type WidgetKind = 'prayer' | 'prayerRow' | 'azkar';

type WerdWidgetsModule = {
  /** Stores what the prayer widgets show (a JSON WidgetSnapshot, or null to clear) and redraws them. */
  setSnapshot(json: string | null): void;
  /** Stores what the azkar widgets show (a JSON AzkarWidgetSnapshot, or null to clear) and redraws them. */
  setAzkarSnapshot(json: string | null): void;
  /**
   * Keeps when the planned alerts come (milliseconds), all of them each time.
   * The widgets' alarms then never hold one back, and the alerts are set again
   * when exact alarms are turned off.
   */
  setAlerts(times: number[]): void;
  /** Asks the launcher to place a widget. False where it cannot. */
  requestPinWidget(kind: WidgetKind): boolean;
};

/** Null where the native module is missing: iOS for now, Expo Go and tests. */
export const WerdWidgets = requireOptionalNativeModule<WerdWidgetsModule>('WerdWidgets');
