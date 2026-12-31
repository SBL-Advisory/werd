import { getCalendars } from 'expo-localization';

/** Whether the phone is set to the 24-hour clock, by hand or by its region. */
export function uses24HourClock(): boolean {
  return getCalendars()[0]?.uses24hourClock === true;
}
