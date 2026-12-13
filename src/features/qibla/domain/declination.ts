import { WMM_COEFFICIENTS, WMM_EPOCH } from './wmm-2025';

// WGS 84 ellipsoid and the model's reference radius, in kilometres.
const A = 6378.137;
const F = 1 / 298.257223563;
const E2 = F * (2 - F);
const REFERENCE_RADIUS = 6371.2;
const MAX_DEGREE = 12;
const RAD = Math.PI / 180;

type Grid = number[][];
const grid = (): Grid =>
  Array.from({ length: MAX_DEGREE + 1 }, () => new Array<number>(MAX_DEGREE + 1).fill(0));

/** Schmidt semi-normalisation factors, computed once. */
const SCHMIDT: Grid = (() => {
  const s = grid();
  s[0]![0] = 1;
  for (let n = 1; n <= MAX_DEGREE; n++) {
    s[n]![0] = (s[n - 1]![0]! * (2 * n - 1)) / n;
    for (let m = 1; m <= n; m++) {
      s[n]![m] = s[n]![m - 1]! * Math.sqrt(((n - m + 1) * (m === 1 ? 2 : 1)) / (n + m));
    }
  }
  return s;
})();

/** The time a date falls at, as a decimal year (2026.5 is about 2 July 2026). */
export function decimalYear(date: Date): number {
  const year = date.getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  return year + (date.getTime() - start) / (end - start);
}

/**
 * Magnetic declination in degrees, east positive, from the World Magnetic Model:
 * the angle from true north to where a compass points. Follows the WMM
 * technical report: geodetic to spherical coordinates, the spherical harmonic
 * sum to degree 12, then back to the geodetic frame.
 */
export function magneticDeclination(
  latitude: number,
  longitude: number,
  year: number,
  altitudeKm = 0,
): number {
  const phi = latitude * RAD;
  const lambda = longitude * RAD;
  const dt = year - WMM_EPOCH;

  // Geodetic to geocentric spherical coordinates.
  const sinPhi = Math.sin(phi);
  const rc = A / Math.sqrt(1 - E2 * sinPhi * sinPhi);
  const p = (rc + altitudeKm) * Math.cos(phi);
  const z = (rc * (1 - E2) + altitudeKm) * sinPhi;
  const r = Math.hypot(p, z);
  const phiC = Math.asin(z / r);

  // Associated Legendre functions of cos(colatitude) and their derivatives
  // with respect to colatitude (Gauss normalised, scaled below).
  const x = Math.sin(phiC);
  const s = Math.cos(phiC);
  const P = grid();
  const dP = grid();
  P[0]![0] = 1;
  for (let n = 1; n <= MAX_DEGREE; n++) {
    for (let m = 0; m <= n; m++) {
      if (m === n) {
        P[n]![n] = s * P[n - 1]![n - 1]!;
        dP[n]![n] = s * dP[n - 1]![n - 1]! + x * P[n - 1]![n - 1]!;
      } else {
        const k = n > 1 ? ((n - 1) ** 2 - m * m) / ((2 * n - 1) * (2 * n - 3)) : 0;
        const p2 = n - 2 >= m ? P[n - 2]![m]! : 0;
        const dp2 = n - 2 >= m ? dP[n - 2]![m]! : 0;
        P[n]![m] = x * P[n - 1]![m]! - k * p2;
        dP[n]![m] = x * dP[n - 1]![m]! - s * P[n - 1]![m]! - k * dp2;
      }
    }
  }

  let north = 0;
  let east = 0;
  let down = 0;
  for (const [n, m, g0, h0, dg, dh] of WMM_COEFFICIENTS) {
    const scale = SCHMIDT[n]![m]!;
    const g = (g0 + dt * dg) * scale;
    const h = (h0 + dt * dh) * scale;
    const ratio = (REFERENCE_RADIUS / r) ** (n + 2);
    const cos = Math.cos(m * lambda);
    const sin = Math.sin(m * lambda);
    north += ratio * (g * cos + h * sin) * dP[n]![m]!;
    east += ratio * m * (g * sin - h * cos) * P[n]![m]!;
    down -= ratio * (n + 1) * (g * cos + h * sin) * P[n]![m]!;
  }
  // At the poles the east component is undefined; the declination is too.
  east = s > 1e-10 ? east / s : 0;

  // Rotate from the spherical frame back to the geodetic one. Declination only
  // needs the horizontal components.
  const tilt = phiC - phi;
  const northGeodetic = north * Math.cos(tilt) - down * Math.sin(tilt);
  return Math.atan2(east, northGeodetic) / RAD;
}
