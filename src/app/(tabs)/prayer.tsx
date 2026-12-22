import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen, TAB_EDGES } from '@/components/screen';
import { LocationActions } from '@/features/location/components/location-actions';
import { placeLabel } from '@/features/location/place';
import { ExactTimingNotice } from '@/features/notifications/components/exact-timing-notice';
import { useNotificationPermission } from '@/features/notifications/use-notification-actions';
import { NextPrayerCard } from '@/features/prayer/components/next-prayer-card';
import { PrayerList } from '@/features/prayer/components/prayer-list';
import { formatGregorian, formatHijri } from '@/features/prayer/domain/format';
import { useCalculationSettings, usePrayerDay } from '@/features/prayer/use-prayer-day';
import { useNow } from '@/hooks/use-now';
import { useSettings } from '@/state/settings-store';
import type { PrayerName } from '@/state/settings-types';
import { space, touchTarget } from '@/theme/theme';

export default function PrayerScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const now = useNow();
  const day = usePrayerDay(now);
  const location = useSettings((s) => s.location);
  const language = useSettings((s) => s.language);
  const hijriAdjustment = useSettings((s) => s.hijriAdjustment);
  const calculation = useCalculationSettings();
  const notifications = useSettings((s) => s.notifications);
  const permission = useNotificationPermission();
  // Bells show only when alerts will really come: switched on and allowed.
  const alerts = useMemo(
    () =>
      notifications.enabled && permission === 'granted'
        ? (Object.fromEntries(
            Object.entries(notifications.prayers).map(([p, a]) => [p, a.enabled]),
          ) as Record<PrayerName, boolean>)
        : undefined,
    [notifications, permission],
  );

  if (!location || !day) {
    return (
      <Screen edges={TAB_EDGES}>
        <AppText variant="title" accessibilityRole="header">
          {t('prayer.title')}
        </AppText>
        <Card>
          <AppText variant="heading">{t('prayer.noLocationTitle')}</AppText>
          <AppText color="muted">{t('prayer.noLocationBody')}</AppText>
        </Card>
        <LocationActions />
      </Screen>
    );
  }

  const hijri = formatHijri(day.date, hijriAdjustment, language);
  const separator = language === 'ar' ? '، ' : ', ';

  return (
    <Screen edges={TAB_EDGES}>
      <View style={styles.header}>
        <AppText variant="title" accessibilityRole="header">
          {t('prayer.title')}
        </AppText>
        <Pressable
          accessibilityRole="link"
          accessibilityHint={t('calendar.open')}
          onPress={() => router.push('/calendar')}
          style={styles.date}
        >
          <AppText color="muted">
            {formatGregorian(day.date, language)}
            {hijri ? `${separator}${hijri}` : ''}
          </AppText>
        </Pressable>
        <View style={styles.place}>
          <AppText variant="small" color="muted" style={styles.placeText}>
            {t('prayer.location', { place: placeLabel(location, language) })}
          </AppText>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${t('prayer.change')} ${t('settings.location')}`}
            onPress={() => router.push('/location-search')}
            hitSlop={8}
            style={styles.change}
          >
            <AppText variant="small" color="accent">
              {t('prayer.change')}
            </AppText>
          </Pressable>
        </View>
      </View>

      {day.next ? <NextPrayerCard next={day.next} now={now} timeZone={location.timeZone} /> : null}

      {alerts ? <ExactTimingNotice /> : null}

      <PrayerList
        times={day.schedule.times}
        next={day.next}
        timeZone={location.timeZone}
        alerts={alerts}
      />

      <Card>
        <AppText variant="small" color="muted">
          {t('prayer.method')}
        </AppText>
        <AppText>{t(`methods.${calculation.methodId}`)}</AppText>
        <AppText variant="small" color="muted">
          {t('prayer.asr')}
        </AppText>
        <AppText>{t(`asr.${calculation.asrMethod}`)}</AppText>
        <Button
          label={t('prayer.settings')}
          kind="secondary"
          onPress={() => router.push('/prayer-settings')}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.xs },
  place: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  placeText: { flexShrink: 1 },
  change: { minHeight: touchTarget, justifyContent: 'center' },
  date: { minHeight: touchTarget, justifyContent: 'center' },
});
