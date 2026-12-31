import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { IconButton } from '@/components/icon-button';
import { NavGroup } from '@/components/nav-group';
import { Screen, TAB_EDGES } from '@/components/screen';
import { LocationActions } from '@/features/location/components/location-actions';
import { placeLabel } from '@/features/location/place';
import { ExactTimingNotice } from '@/features/notifications/components/exact-timing-notice';
import { useNotificationPermission } from '@/features/notifications/use-notification-actions';
import { MethodOfferCard } from '@/features/prayer/components/method-offer-card';
import { PrayerThread } from '@/features/prayer/components/prayer-thread';
import { formatGregorian, formatHijri } from '@/features/prayer/domain/format';
import { useCalculationSettings, usePrayerDay } from '@/features/prayer/use-prayer-day';
import { useNow } from '@/hooks/use-now';
import { listSeparator } from '@/i18n/punctuation';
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

  const openAlerts = () => router.push('/notification-settings');
  const alertState = !notifications.enabled
    ? t('notifications.turnedOff')
    : permission !== null && permission !== 'granted'
      ? t('notifications.permissionOff')
      : t('notifications.turnedOn');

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
  const separator = listSeparator(language);

  return (
    <Screen edges={TAB_EDGES}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <AppText variant="title" accessibilityRole="header" style={styles.title}>
            {t('prayer.title')}
          </AppText>
          <IconButton
            icon="sliders"
            label={t('prayer.settings')}
            onPress={() => router.push('/prayer-settings')}
          />
        </View>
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

      <MethodOfferCard />
      {alerts ? <ExactTimingNotice /> : null}

      <PrayerThread
        times={day.schedule.times}
        next={day.next}
        previous={day.previous}
        now={now}
        timeZone={location.timeZone}
        alerts={alerts}
        onAlertPress={openAlerts}
      />

      <NavGroup
        rows={[
          {
            key: 'notifications',
            icon: 'bell',
            title: t('notifications.title'),
            detail: alertState,
            onPress: openAlerts,
          },
          {
            key: 'method',
            icon: 'sliders',
            title: t('prayer.method'),
            detail: `${t(`methods.${calculation.methodId}`)}${separator}${t(`asr.${calculation.asrMethod}`)}`,
            onPress: () => router.push('/prayer-settings'),
          },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { flex: 1 },
  place: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  placeText: { flexShrink: 1 },
  change: { minHeight: touchTarget, justifyContent: 'center' },
  date: { minHeight: touchTarget, justifyContent: 'center' },
});
