import { getLocales } from 'expo-localization';

import type { CalculationSettings } from '@/state/settings-types';

import { suggestedMethod } from './methods';

export function deviceRegion(): string | null {
  return getLocales()[0]?.regionCode ?? null;
}

export function defaultCalculation(region = deviceRegion()): CalculationSettings {
  return {
    methodId: suggestedMethod(region),
    asrMethod: 'standard',
    highLatitudeRule: 'recommended',
    adjustmentsMinutes: {},
  };
}
