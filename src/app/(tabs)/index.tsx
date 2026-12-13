import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon } from '@/components/icons';
import { Rosette } from '@/components/rosette';
import { Screen, TAB_EDGES } from '@/components/screen';
import { HomeAzkarCard } from '@/features/azkar/components/home-azkar-card';
import { deviceTimeZone } from '@/features/location/device-location';
import { placeLabel } from '@/features/location/place';
import { NextPrayerCard } from '@/features/prayer/components/next-prayer-card';
import { PrayerList } from '@/features/prayer/components/prayer-list';
import { formatGregorian, formatHijri } from '@/features/prayer/domain/format';
import { calendarDateIn } from '@/features/prayer/domain/zoned-date';
import { usePrayerDay } from '@/features/prayer/use-prayer-day';
import { useNow } from '@/hooks/use-now';
import { useSettings } from '@/state/settings-store';
import { radius, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

export default function HomeScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const now = useNow();
  const day = usePrayerDay(now);
  const language = useSettings((s) => s.language);
  const location = useSettings((s) => s.location);
  const hijriAdjustment = useSettings((s) => s.hijriAdjustment);

  // Without a saved location, the date is the one on the phone.
  const today = day?.date ?? calendarDateIn(now, deviceTimeZone());
  const hijri = formatHijri(today, hijriAdjustment, language);
  const separator = language === 'ar' ? '، ' : ', ';

  return (
    <Screen edges={TAB_EDGES}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <Rosette size={30} />
          <AppText variant="display" color="ink" style={styles.wordmark}>
            {t('app.name')}
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.settings')}
          onPress={() => router.push('/settings')}
          style={[styles.iconButton, { backgroundColor: colors.surface2 }]}
        >
          <Icon name="settings" color={colors.ink} size={22} />
        </Pressable>
      </View>
      <View>
        <AppText variant="title">{t('home.greeting')}</AppText>
        <Pressable
          accessibilityRole="link"
          accessibilityHint={t('calendar.open')}
          onPress={() => router.push('/calendar')}
          style={styles.date}
        >
          <AppText color="muted">
            {formatGregorian(today, language)}
            {hijri ? `${separator}${hijri}` : ''}
          </AppText>
        </Pressable>
      </View>

      {location && day ? (
        <>
          {day.next ? (
            <NextPrayerCard
              next={day.next}
              now={now}
              timeZone={location.timeZone}
              footnote={placeLabel(location, language)}
            />
          ) : null}
          <PrayerList
            compact
            times={day.schedule.times}
            next={day.next}
            timeZone={location.timeZone}
          />
        </>
      ) : (
        <View style={styles.noLocation}>
          <AppText color="muted">{t('prayer.noLocationBody')}</AppText>
          <Button label={t('prayer.noLocationTitle')} onPress={() => router.push('/settings')} />
        </View>
      )}

      <HomeAzkarCard now={now} day={day} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wordmark: { fontSize: 26, lineHeight: 40 },
  iconButton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noLocation: { gap: 8 },
  date: { minHeight: touchTarget, justifyContent: 'center' },
});
