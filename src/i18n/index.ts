import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import type { Language } from '@/state/settings-types';

import { ar } from './ar';
import { en } from './en';

const i18n = createInstance();

export const resources = { ar: { translation: ar }, en: { translation: en } } as const;

export function initI18n(language: Language): typeof i18n {
  if (!i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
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

export { i18n };
