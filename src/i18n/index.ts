import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import type { Language } from '@/state/settings-types';

import { ar } from './ar';
import { en } from './en';

const i18n = createInstance();

export const resources = { ar: { translation: ar }, en: { translation: en } } as const;

let initialized: Promise<unknown> | null = null;

export function initI18n(language: Language): typeof i18n {
  if (!initialized) {
    initialized = i18n.use(initReactI18next).init({
      resources,
      lng: language,
      fallbackLng: 'ar',
      interpolation: { escapeValue: false },
      returnNull: false,
    });
  } else if (i18n.language !== language) {
    void i18n.changeLanguage(language);
  }
  return i18n;
}

/** The instance once its strings are loaded, for use outside React, such as in a background task. */
export async function readyI18n(language: Language): Promise<typeof i18n> {
  initI18n(language);
  await initialized;
  return i18n;
}

export { i18n };
