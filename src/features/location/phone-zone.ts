import { isValidTimeZone, utcOffsetMinutes } from '@/features/prayer/domain/zoned-date';
import type { UserLocation } from '@/state/settings-types';

import { areNeighbours, countryOfZone, presentName, zonesOfCountry } from './zones';

const DAY_MS = 86_400_000;
/** A Wednesday at noon UTC. */
const A_WEDNESDAY = Date.UTC(2026, 0, 7, 12);

/** Names of UTC, which a phone is on before it has been given a zone. */
const UNSET = ['UTC', 'GMT', 'Etc/UTC', 'Etc/GMT'];

/** The phone's zone if something can be concluded from it. */
export function knownPhoneZone(zone: string): string | undefined {
  return UNSET.includes(presentName(zone)) || !isValidTimeZone(zone) ? undefined : zone;
}

const clocks = new Map<string, boolean>();

/**
 * Whether two zones are names for the same clock: they agree all through the
 * coming year, not only now. In summer Cairo's clock reads as Makkah's does,
 * and in winter it does not. They are compared in the middle of each week,
 * because clocks change around the weekend, some a day or two before others.
 */
export function sameClock(a: string, b: string, now = new Date()): boolean {
  if (a === b) return true;
  const week = Math.floor((now.getTime() - A_WEDNESDAY) / (7 * DAY_MS));
  const key = [...[a, b].sort(), week].join('|');
  let same = clocks.get(key);
  if (same === undefined) {
    same = isValidTimeZone(a) && isValidTimeZone(b);
    for (let i = 0; same && i <= 53; i++) {
      const instant = new Date(A_WEDNESDAY + (week + i) * 7 * DAY_MS);
      same = utcOffsetMinutes(instant, a) === utcOffsetMinutes(instant, b);
    }
    clocks.set(key, same);
  }
  return same;
}

/**
 * Whether a phone that goes from one zone to the other is still in the same
 * place as far as its zones can tell: two names of one zone, or zones of one
 * country whose clocks agree all year. Zones of two countries are a journey even
 * then, as from Istanbul or Kuwait to Makkah: the sun is elsewhere. An offset set
 * by hand has no country, so there only the clock counts.
 */
export function samePlaceZone(a: string, b: string, now = new Date()): boolean {
  if (presentName(a) === presentName(b) || areNeighbours(a, b)) return true;
  const [here, there] = [countryOfZone(a), countryOfZone(b)];
  return (!here || !there || here === there) && sameClock(a, b, now);
}

/**
 * The zone of the place's own country on whose clock its times are shown, or
 * undefined when there is none. The city list has a few cities on a neighbour's
 * zone, such as Hanoi on Asia/Bangkok, where phones are on Asia/Ho_Chi_Minh.
 */
export function zoneInOwnCountry(location: UserLocation): string | undefined {
  const { countryCode, timeZone } = location;
  if (!countryCode || countryOfZone(timeZone) === countryCode) return timeZone;
  return zonesOfCountry(countryCode).find((zone) => sameClock(zone, timeZone));
}

/**
 * Whether a phone on this zone can be at the place. A neighbour's zone that the
 * city list gives it counts too, until the phone has been seen on the country's
 * own: from then on Asia/Bangkok is Bangkok, not Hanoi.
 */
export function isZoneOfPlace(location: UserLocation, zone: string): boolean {
  const own = zoneInOwnCountry(location);
  if (own && samePlaceZone(zone, own)) return true;
  const before = location.phoneTimeZone;
  return samePlaceZone(zone, location.timeZone) && !(own && before && samePlaceZone(before, own));
}

const clocksDiffer = (a: string, b: string, at: Date) =>
  utcOffsetMinutes(at, a) !== utcOffsetMinutes(at, b);

/** Whether the place's clock and the phone's read differently now. */
export function readsDifferently(
  location: UserLocation,
  phoneZone: string,
  now = new Date(),
): boolean {
  return knownPhoneZone(phoneZone) !== undefined && clocksDiffer(location.timeZone, phoneZone, now);
}

/**
 * The phone's zone at the time a place was saved, for one saved before Werd
 * kept it. A position read from the phone took a zone whose clock then agreed
 * with the phone's. So where the phone's present zone disagrees with it, then
 * or now, the phone had the place's zone and has changed. A city chosen by hand
 * says nothing about the phone: it may be the family's, far away on purpose.
 *
 * Between two countries on one clock that does not show, and is let be, except
 * in Saudi Arabia: a position outside it came from a phone that has since
 * travelled there, most likely to Makkah.
 */
export function phoneZoneOfOldSave(
  location: UserLocation,
  savedAt: Date,
  phoneZone: string,
  now = new Date(),
): string | undefined {
  if (location.source !== 'device' || !knownPhoneZone(phoneZone)) return undefined;
  const moments = Number.isNaN(savedAt.getTime()) ? [now] : [savedAt, now];
  const arrivedInSaudiArabia =
    countryOfZone(phoneZone) === 'SA' && !samePlaceZone(location.timeZone, phoneZone, now);
  return arrivedInSaudiArabia ||
    moments.some((at) => clocksDiffer(location.timeZone, phoneZone, at))
    ? location.timeZone
    : undefined;
}

/**
 * The zone to remember for the phone once it is on the place's own zone, or
 * undefined when there is nothing new. Someone who chose Makkah before leaving
 * Cairo is there now, so going back to Cairo's zone is a change.
 */
export function phoneZoneToRemember(location: UserLocation, phoneZone: string): string | undefined {
  const zone = knownPhoneZone(phoneZone);
  if (!zone || !isZoneOfPlace(location, zone)) return undefined;
  const before = location.phoneTimeZone;
  return before && samePlaceZone(before, zone) ? undefined : zone;
}

/**
 * The phone's zone when it has changed since the place was saved and is not the
 * place's own, or null: the user may be somewhere else.
 */
export function zoneElsewhere(location: UserLocation, phoneZone: string): string | null {
  const zone = knownPhoneZone(phoneZone);
  const before = location.phoneTimeZone;
  if (!zone || !before) return null;
  return samePlaceZone(zone, before) || isZoneOfPlace(location, zone) ? null : zone;
}

/**
 * Whether the phone's zone leaves it open that the user is at the place, however
 * long it has been so: a city saved by hand can be far away from the start. Within
 * one country only a change is a sign.
 */
export function isPlaceInDoubt(location: UserLocation, phoneZone: string): boolean {
  if (zoneElsewhere(location, phoneZone) !== null) return true;
  const zone = knownPhoneZone(phoneZone);
  if (!zone || isZoneOfPlace(location, zone)) return false;
  return countryOfZone(zone) !== (location.countryCode ?? countryOfZone(location.timeZone));
}

/**
 * The same as `zoneElsewhere`, or null once the user has answered that the place
 * stays: in that zone, or for good in a zone close by.
 */
export function zoneToAskAbout(
  location: UserLocation,
  phoneZone: string,
  kept: string | null,
  keptNearby: readonly string[] = [],
): string | null {
  const zone = zoneElsewhere(location, phoneZone);
  if (zone === null) return null;
  const answers = kept === null ? keptNearby : [kept, ...keptNearby];
  return answers.some((answer) => samePlaceZone(answer, zone)) ? null : zone;
}

/**
 * Whether the phone has left the zone in which the user kept the place. The
 * answer is then forgotten: it was given for one stay, not for the next trip.
 */
export function hasLeftKeptZone(kept: string, phoneZone: string): boolean {
  const zone = knownPhoneZone(phoneZone);
  return zone !== undefined && !samePlaceZone(kept, zone);
}
