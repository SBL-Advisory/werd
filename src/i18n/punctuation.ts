import type { Language } from '@/state/settings-types';

/** What separates the parts of a line that are shown or read out together: the Arabic comma or the Latin one. */
export function listSeparator(language: Language): string {
  return language === 'ar' ? '، ' : ', ';
}
