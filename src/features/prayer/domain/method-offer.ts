import { countryMethod, suggestedMethod, type CalculationMethodId } from './methods';

/** A country and a method the user keeps there, such as "EG:NorthAmerica". */
const pair = (countryCode: string, method: CalculationMethodId) =>
  `${countryCode.toUpperCase()}:${method}`;

export type MethodOffer = {
  method: CalculationMethodId;
  /** False when it is only the method Werd suggests where a country has none of its own. */
  ofCountry: boolean;
};

/**
 * The method to offer in place of the saved one, or null when there is nothing
 * to ask.
 *
 * In a country with its own method, any other saved method is asked about. In
 * the rest there is nothing to compare a choice with, so only a method that
 * looks like the guess from the phone's region is: `regionMethod` is the method
 * of that region, or null when it has none.
 */
export function methodToOffer(
  saved: CalculationMethodId | null | undefined,
  countryCode: string | null | undefined,
  regionMethod: CalculationMethodId | null,
  kept: readonly string[],
): MethodOffer | null {
  if (!saved || !countryCode || kept.includes(pair(countryCode, saved))) return null;
  const own = countryMethod(countryCode);
  if (!own && saved !== regionMethod) return null;
  const method = suggestedMethod(countryCode);
  return method === saved ? null : { method, ofCountry: own !== null };
}

/** The answers with one more: this method stays in this country, and is not asked about again. */
export function keepMethod(
  kept: string[],
  countryCode: string,
  method: CalculationMethodId,
): string[] {
  const answer = pair(countryCode, method);
  return kept.includes(answer) ? kept : [...kept, answer];
}
