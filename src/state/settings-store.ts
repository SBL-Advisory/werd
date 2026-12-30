import { create } from 'zustand';

import {
  saveAppSetting,
  saveCalculation,
  saveLocation,
  savePhoneZone,
} from '@/db/settings-repository';
import type { Database } from '@/db/types';
import { keepMethod } from '@/features/prayer/domain/method-offer';
import { suggestedMethod } from '@/features/prayer/domain/methods';

import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type CalculationSettings,
  type UserLocation,
} from './settings-types';

type SettingsState = AppSettings & {
  hydrated: boolean;
  location: UserLocation | null;
  calculation: CalculationSettings | null;
  /**
   * Goes up as soon as a place is chosen, or kept. Whoever waits for something
   * about the place, such as a position, can tell that the user has moved on.
   */
  locationRevision: number;
  /** Loads saved values. Called once at start-up. */
  hydrate(values: {
    settings: AppSettings;
    location: UserLocation | null;
    calculation: CalculationSettings | null;
  }): void;
  setSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): Promise<void>;
  setLocation(location: UserLocation): Promise<void>;
  /**
   * Saves that the place stays as it is while the phone is on this other time
   * zone, or for good where that zone is close to the place.
   */
  keepLocation(phoneZone: string, nearby: boolean): Promise<void>;
  /** Saves the zone the phone has at the saved place. The place itself does not change. */
  rememberPhoneZone(zone: string): Promise<void>;
  /**
   * Saves the calculation settings. A method picked by hand while the country is
   * known is a choice, not a guess, so it is not asked about afterwards.
   */
  setCalculation(calculation: CalculationSettings): Promise<void>;
};

let database: Database | null = null;

/** Connects the store to the database it saves to. */
export function attachDatabase(db: Database): void {
  database = db;
}

function db(): Database {
  if (!database) throw new Error('Settings store used before the database was attached');
  return database;
}

export const useSettings = create<SettingsState>((set, get) => ({
  ...DEFAULT_SETTINGS,
  hydrated: false,
  location: null,
  calculation: null,
  locationRevision: 0,
  hydrate: ({ settings, location, calculation }) =>
    set({ ...settings, location, calculation, hydrated: true }),
  setSetting: async (key, value) => {
    await saveAppSetting(db(), key, value);
    set({ [key]: value } as Partial<SettingsState>);
  },
  setLocation: async (location) => {
    set((s) => ({ locationRevision: s.locationRevision + 1 }));
    // First: without its answers the old place is only asked about once more.
    if (get().keptNearbyZones.length > 0) await get().setSetting('keptNearbyZones', []);
    await saveLocation(db(), location);
    set({ location });
  },
  keepLocation: async (phoneZone, nearby) => {
    set((s) => ({ locationRevision: s.locationRevision + 1 }));
    const { keptNearbyZones: kept, setSetting } = get();
    await (nearby
      ? setSetting('keptNearbyZones', [...kept, phoneZone])
      : setSetting('keptInZone', phoneZone));
  },
  rememberPhoneZone: async (phoneTimeZone) => {
    await savePhoneZone(db(), phoneTimeZone);
    set(({ location }) => (location ? { location: { ...location, phoneTimeZone } } : {}));
  },
  setCalculation: async (calculation) => {
    const { calculation: before, location, keptMethods: kept } = get();
    const { methodId } = calculation;
    const country = location?.countryCode;
    const keptMethods =
      country && methodId !== before?.methodId && methodId !== suggestedMethod(country)
        ? keepMethod(kept, country, methodId)
        : kept;
    // First, since an answer without its method does no harm if the next save fails.
    if (keptMethods !== kept) await saveAppSetting(db(), 'keptMethods', keptMethods);
    await saveCalculation(db(), calculation);
    set({ calculation, keptMethods });
  },
}));
