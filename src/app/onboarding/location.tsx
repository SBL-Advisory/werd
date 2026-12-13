import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { LocateMessage, useDeviceLocate } from '@/features/location/use-device-locate';
import { useSettings } from '@/state/settings-store';
import { space } from '@/theme/theme';

export default function LocationStep() {
  const { t } = useTranslation();
  const router = useRouter();
  const location = useSettings((s) => s.location);
  const { status, locate } = useDeviceLocate();
  const locating = status === 'locating';

  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {t('onboarding.locationTitle')}
      </AppText>
      <AppText color="muted">{t('onboarding.locationBody')}</AppText>
      <Button
        label={locating ? t('onboarding.locating') : t('onboarding.useDeviceLocation')}
        busy={locating}
        kind={location ? 'secondary' : 'primary'}
        onPress={locate}
      />
      {location ? (
        <Card>
          <AppText variant="heading">{t('onboarding.locationSaved')}</AppText>
          <AppText color="muted">
            {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)} · {location.timeZone}
          </AppText>
        </Card>
      ) : null}
      <LocateMessage status={status} />
      <View style={styles.actions}>
        <Button
          label={location ? t('onboarding.continue') : t('onboarding.skipLocation')}
          kind={location ? 'primary' : 'secondary'}
          disabled={locating}
          onPress={() => router.push('/onboarding/method')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ actions: { gap: space.sm, marginTop: space.lg } });
