const RAD = Math.PI / 180;

/**
 * The Kaaba, in degrees (WGS 84). The bearing changes by less than a hundredth
 * of a degree for a shift of a few metres, so this precision is ample.
 */
export const KAABA = { latitude: 21.422487, longitude: 39.826206 } as const;

const EARTH_RADIUS_KM = 6371.0088;

/** Brings any angle into 0 to 360 degrees. */
export function normalizeDegrees(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

/** Brings any angle into -180 to 180 degrees, the shortest turn. */
export function signedDegrees(angle: number): number {
  const a = normalizeDegrees(angle);
  return a > 180 ? a - 360 : a;
}

/**
 * The Qibla direction: the initial great-circle bearing from a place to the
 * Kaaba, in degrees clockwise from true north. Null at the Kaaba itself.
 */
export function qiblaBearing(latitude: number, longitude: number): number | null {
  const phi1 = latitude * RAD;
  const phi2 = KAABA.latitude * RAD;
  const dLambda = (KAABA.longitude - longitude) * RAD;
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  if (Math.abs(x) < 1e-12 && Math.abs(y) < 1e-12) return null;
  return normalizeDegrees(Math.atan2(y, x) / RAD);
}

type Point = { latitude: number; longitude: number };

/** Great-circle distance between two points, in kilometres. */
export function distanceKm(from: Point, to: Point): number {
  const phi1 = from.latitude * RAD;
  const phi2 = to.latitude * RAD;
  const dPhi = phi2 - phi1;
  const dLambda = (to.longitude - from.longitude) * RAD;
  const a = Math.sin(dPhi / 2) ** 2 + Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Great-circle distance to the Kaaba, in kilometres. */
export function distanceToKaabaKm(latitude: number, longitude: number): number {
  return distanceKm({ latitude, longitude }, KAABA);
}
