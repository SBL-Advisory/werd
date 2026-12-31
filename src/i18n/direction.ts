import { reloadAppAsync } from 'expo';
import { I18nManager } from 'react-native';

import type { Language } from '@/state/settings-types';

export const isRtlLanguage = (language: Language): boolean => language === 'ar';

/** True when the running layout direction does not match the language. */
export function directionMismatch(language: Language, currentIsRtl = I18nManager.isRTL): boolean {
  return currentIsRtl !== isRtlLanguage(language);
}

/**
 * Sets the layout direction for the language. It is stored even when the layout
 * already matches: otherwise the direction would keep following the phone's
 * language, and turn around when that changes while the app is open.
 *
 * React Native applies a change only on the next start, so the app reloads when
 * the direction changes. Resolves to whether it did.
 */
export async function applyDirection(language: Language): Promise<boolean> {
  const rtl = isRtlLanguage(language);
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  if (!directionMismatch(language)) return false;
  await reloadAppAsync('Layout direction changed');
  return true;
}
