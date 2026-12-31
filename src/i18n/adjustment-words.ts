import { i18n } from '.';

/**
 * An adjustment for screen readers, such as "2 days added". `amount` is its size in words.
 * The Arabic text puts it where a 2 has the form `ARABIC_UNITS` holds.
 */
export function adjustmentWords(value: number, amount: string): string {
  if (value === 0) return i18n.t('prayerSettings.unchanged');
  return i18n.t(value > 0 ? 'prayerSettings.added' : 'prayerSettings.removed', { amount });
}
