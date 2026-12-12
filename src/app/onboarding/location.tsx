import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { LocationActions } from '@/features/location/components/location-actions';
import { placeLabel } from '@/features/location/place';
import { useSettings } from '@/state/settings-store';
import { space } from '@/theme/theme';

export default function LocationStep() {
  const { t } = useTranslation();
  const router = useRouter();
  const location = useSettings((s) => s.location);
  const language = useSettings((s) => s.language);

  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {t('onboarding.locationTitle')}
      </AppText>
      <AppText color="muted">{t('onboarding.locationBody')}</AppText>
      {location ? (
        <Card>
          <AppText variant="heading">{t('onboarding.locationSaved')}</AppText>
          <AppText>{placeLabel(location, language)}</AppText>
          <AppText variant="small" color="muted">
            {t('location.timeZone', { zone: location.timeZone })}
          </AppText>
        </Card>
      ) : null}
      <LocationActions primary="device" />
      <View style={styles.actions}>
        <Button
          label={location ? t('onboarding.continue') : t('onboarding.skipLocation')}
          kind={location ? 'primary' : 'secondary'}
          onPress={() => router.push('/onboarding/method')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ actions: { gap: space.sm, marginTop: space.lg } });
