import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Rosette } from '@/components/rosette';
import { Screen, TAB_EDGES } from '@/components/screen';
import { HomeAzkarCard } from '@/features/azkar/components/home-azkar-card';
import { CalendarLink } from '@/features/calendar/components/calendar-link';
import { deviceTimeZone } from '@/features/location/device-location';
import { placeLabel } from '@/features/location/place';
import { DayRing } from '@/features/prayer/components/day-ring';
import { MethodOfferCard } from '@/features/prayer/components/method-offer-card';
import { calendarDateIn } from '@/features/prayer/domain/zoned-date';
import { usePrayerDay } from '@/features/prayer/use-prayer-day';
import { useNow } from '@/hooks/use-now';
import { useSettings } from '@/state/settings-store';
import { space } from '@/theme/theme';

export default function HomeScreen() {
  const { t } = useTranslation();
  const now = useNow();
  const day = usePrayerDay(now);
  const language = useSettings((s) => s.language);
  const location = useSettings((s) => s.location);

  // Without a saved location, the date is the one on the phone.
  const today = day?.date ?? calendarDateIn(now, deviceTimeZone());

  return (
    <Screen edges={TAB_EDGES}>
      <View style={styles.brand}>
        <Rosette size={30} />
        <AppText variant="display" color="ink" style={styles.wordmark}>
          {t('app.name')}
        </AppText>
      </View>
      <View>
        <AppText variant="title">{t('home.greeting')}</AppText>
        <CalendarLink date={today} />
      </View>

      {location && day ? (
        <View>
          <DayRing day={day} now={now} timeZone={location.timeZone} />
          <AppText variant="small" color="muted" style={styles.place}>
            {placeLabel(location, language)}
          </AppText>
        </View>
      ) : (
        <View style={styles.noLocation}>
          <AppText color="muted">{t('prayer.noLocationBody')}</AppText>
          <Button
            label={t('prayer.noLocationTitle')}
            onPress={() => router.navigate('/settings')}
          />
        </View>
      )}

      <HomeAzkarCard now={now} />
      <MethodOfferCard />
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  wordmark: { fontSize: 26, lineHeight: 40 },
  place: { textAlign: 'center' },
  noLocation: { gap: space.sm },
});
