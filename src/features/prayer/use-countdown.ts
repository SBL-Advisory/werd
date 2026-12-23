import { useTranslation } from 'react-i18next';

import { durationShort, durationWords } from '@/i18n/numbers';
import { useSettings } from '@/state/settings-store';

import { secondsUntil, splitDuration } from './domain/schedule';

/**
 * How long until a prayer, short for the screen and in words for screen readers.
 *
 * Rounded up, as countdowns are read: 30 seconds left is "1 min". The screens
 * refresh on each whole minute, when the rounded value changes.
 */
export function useCountdown(time: Date, now: Date): { short: string; words: string } {
  const { t } = useTranslation();
  const language = useSettings((s) => s.language);
  const minutesLeft = Math.ceil(secondsUntil(time, now) / 60);
  if (minutesLeft === 0) {
    const text = t('prayer.lessThanMinute');
    return { short: text, words: text };
  }
  const { hours, minutes } = splitDuration(minutesLeft * 60);
  return {
    short: durationShort(hours, minutes, language),
    words: durationWords(hours, minutes, language),
  };
}
