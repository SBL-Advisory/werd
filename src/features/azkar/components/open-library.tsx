import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';

/** The way from a list of the reader's own that is empty to the azkar that can fill it. */
export function OpenLibrary() {
  const { t } = useTranslation();
  return (
    <Button
      kind="secondary"
      label={t('azkar.openLibrary')}
      onPress={() => router.push('/library')}
    />
  );
}
