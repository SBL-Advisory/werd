import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { formatGregorian, formatHijri } from '@/features/prayer/domain/format';
import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';
import type { CalendarDate } from '@/features/prayer/domain/zoned-date';
import { useFormatTime } from '@/features/prayer/use-format-time';
import { useCalculationSettings } from '@/features/prayer/use-prayer-day';
import { listSeparator } from '@/i18n/punctuation';
import { useSettings } from '@/state/settings-store';
import type { UserLocation } from '@/state/settings-types';
import { space } from '@/theme/theme';

type Props = { date: CalendarDate; isToday: boolean; location: UserLocation };

/** The prayer times of one day of the calendar, under its date in both calendars. */
export function DayTimes({ date, isToday, location }: Props) {
  const { t } = useTranslation();
  const language = useSettings((s) => s.language);
  const adjustment = useSettings((s) => s.hijriAdjustment);
  const settings = useCalculationSettings();
  const formatTime = useFormatTime(location.timeZone);
  const separator = listSeparator(language);
  const { year, month, day } = date;
  const { times } = useMemo(
    () => adhanProvider.daily(location, { year, month, day }, settings),
    [location, settings, year, month, day],
  );
  const hijri = formatHijri(date, adjustment, language);

  return (
    <Card>
      <View>
        <AppText variant="small" color="muted">
          {t('prayer.title')}
        </AppText>
        <AppText variant="heading" accessibilityRole="header">
          {isToday ? `${t('calendar.todayMark')}${separator}` : ''}
          {formatGregorian(date, language)}
        </AppText>
        {hijri ? (
          <AppText variant="small" color="muted">
            {hijri}
          </AppText>
        ) : null}
      </View>
      {times.map(({ prayer, time }) => {
        const name = t(`prayers.${prayer}`);
        const clock = time ? formatTime(time) : t('prayer.unavailable');
        return (
          <View
            key={prayer}
            accessible
            accessibilityLabel={`${name}${separator}${clock}`}
            style={styles.row}
          >
            <AppText style={styles.name}>{name}</AppText>
            <AppText variant="heading">{clock}</AppText>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { flex: 1 },
});
