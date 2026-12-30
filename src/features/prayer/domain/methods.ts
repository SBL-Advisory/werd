/**
 * Calculation methods offered in settings. IDs are the keys of adhan's
 * CalculationMethod, checked by a test.
 */
export const CALCULATION_METHODS = [
  'MuslimWorldLeague',
  'NorthAmerica',
  'UmmAlQura',
  'Egyptian',
  'Karachi',
  'MoonsightingCommittee',
  'Dubai',
  'Kuwait',
  'Qatar',
  'Singapore',
  'Turkey',
  'Tehran',
] as const;

export type CalculationMethodId = (typeof CALCULATION_METHODS)[number];

export const HIGH_LATITUDE_RULES = [
  'recommended',
  'MiddleOfTheNight',
  'SeventhOfTheNight',
  'TwilightAngle',
] as const;
// Keys of adhan's HighLatitudeRule ('recommended' is its function that picks one
// from the latitude). Checked by a test.
export type HighLatitudeRule = (typeof HIGH_LATITUDE_RULES)[number];

// A suggestion only where the method is named after, or set by, a national body.
// Elsewhere Muslim World League is suggested. The user always chooses; no method
// is presented as the correct one.
const BY_REGION: Partial<Record<string, CalculationMethodId>> = {
  SA: 'UmmAlQura',
  EG: 'Egyptian',
  PK: 'Karachi',
  AE: 'Dubai',
  KW: 'Kuwait',
  QA: 'Qatar',
  SG: 'Singapore',
  TR: 'Turkey',
  IR: 'Tehran',
  US: 'NorthAmerica',
  CA: 'NorthAmerica',
};

/** The country's own method, or null where Werd knows of none. */
export function countryMethod(regionCode: string | null | undefined): CalculationMethodId | null {
  return (regionCode && BY_REGION[regionCode.toUpperCase()]) || null;
}

export function suggestedMethod(regionCode: string | null | undefined): CalculationMethodId {
  return countryMethod(regionCode) ?? 'MuslimWorldLeague';
}
