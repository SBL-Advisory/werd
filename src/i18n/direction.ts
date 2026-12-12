import { reloadAppAsync } from 'expo';
import { I18nManager } from 'react-native';

import type { Language } from '@/state/settings-types';

export const isRtlLanguage = (language: Language): boolean => language === 'ar';

/** True when the running layout direction does not match the language. */
export function directionMismatch(language: Language, currentIsRtl = I18nManager.isRTL): boolean {
  return currentIsRtl !== isRtlLanguage(language);
}

/**
 * Sets the layout direction for the language. React Native applies a direction
 * change only on the next start, so the app reloads when the direction changes.
 */
export async function applyDirection(language: Language): Promise<void> {
  if (!directionMismatch(language)) return;
  const rtl = isRtlLanguage(language);
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  await reloadAppAsync('Layout direction changed');
}
