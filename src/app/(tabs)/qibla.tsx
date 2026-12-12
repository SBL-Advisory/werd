import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { PlaceholderCard } from '@/components/placeholder-card';
import { Screen, TAB_EDGES } from '@/components/screen';

export default function QiblaScreen() {
  const { t } = useTranslation();
  return (
    <Screen edges={TAB_EDGES}>
      <AppText variant="title" accessibilityRole="header">
        {t('qibla.title')}
      </AppText>
      <PlaceholderCard text={t('qibla.comingSoon')} />
    </Screen>
  );
}
