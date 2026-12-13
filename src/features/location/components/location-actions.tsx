import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { space } from '@/theme/theme';

import { LocateMessage, useDeviceLocate } from '../use-device-locate';

type Props = {
  /** Which action leads: the device location before one is set, the city search after. */
  primary?: 'device' | 'city';
};

/** Use the device location, or choose a city by hand. Shown wherever a location is set. */
export function LocationActions({ primary = 'device' }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const { status, locate } = useDeviceLocate();
  const locating = status === 'locating';

  return (
    <View style={styles.actions}>
      <Button
        label={locating ? t('onboarding.locating') : t('onboarding.useDeviceLocation')}
        busy={locating}
        kind={primary === 'device' ? 'primary' : 'secondary'}
        onPress={locate}
      />
      <Button
        label={t('location.chooseCity')}
        kind={primary === 'city' ? 'primary' : 'secondary'}
        disabled={locating}
        onPress={() => router.push('/location-search')}
      />
      <LocateMessage status={status} />
    </View>
  );
}

const styles = StyleSheet.create({ actions: { gap: space.sm } });
