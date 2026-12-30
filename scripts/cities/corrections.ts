/**
 * Mistakes in the GeoNames files that would show in the app, by GeoNames id. Read
 * the diff of cities.json after every rebuild and add new ones here: the population
 * decides the order of the search results, and the position the prayer times.
 */

/** Left out: small places whose population is a typing mistake that puts them among the largest cities. */
export const EXCLUDED_IDS: ReadonlySet<number> = new Set([
  1431383, // Hanjishart, IN: the population is its own id
  13734198, // Hanjishart, IN, entered twice
  506182, // Port-Vladimir, RU: a village listed with 339,094 people
]);

/** Right positions, as [latitude, longitude]. */
export const POSITIONS: Readonly<Record<number, readonly [number, number]>> = {
  2262912: [38.801, -9.3783], // Sintra, PT: moved 36 km south into the sea
};

/** English names to show instead of the listed one, which is then not searched either. */
export const ENGLISH_NAMES: Readonly<Record<number, string>> = {
  284375: 'Beitar Illit', // PS, listed as Battir, the village beside it (284376)
  360761: 'Mansoura', // EG, listed as Al Mansurah: two small Algerian towns are listed as Mansoura
};

/** Right time zones. */
export const ZONES: Readonly<Record<number, string>> = {
  3527545: 'America/Mexico_City', // Frontera, MX: in Tabasco, listed with Yucatan's zone
};
