import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';

/** Says that nothing is scheduled before a location is set, with the button to set one. */
export function NeedsLocation() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <>
      <AppText>{t('notifications.startWithLocation')}</AppText>
      <Button
        label={t('location.chooseCity')}
        kind="secondary"
        onPress={() => router.push('/location-search')}
      />
    </>
  );
}
