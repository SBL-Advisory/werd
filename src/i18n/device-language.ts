import { getLocales } from 'expo-localization';

import { LANGUAGES, type Language } from '@/state/settings-types';

/** The first language of the phone that Werd has, or Arabic when it has none of them. */
export function deviceLanguage(): Language {
  for (const { languageCode } of getLocales()) {
    const known = LANGUAGES.find((language) => language === languageCode);
    if (known) return known;
  }
  return 'ar';
}
