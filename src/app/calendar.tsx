import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon, type IconName } from '@/components/icons';
import { HEADER_EDGES, Screen } from '@/components/screen';
import { MonthGrid } from '@/features/calendar/components/month-grid';
import {
  hijriSupported,
  monthLabel,
  monthOf,
  nextMonth,
  otherMonthsLabel,
  previousMonth,
  type CalendarMode,
} from '@/features/calendar/domain/month';
import { deviceTimeZone } from '@/features/location/device-location';
import {
  addDays,
  calendarDateIn,
  dateKey,
  type CalendarDate,
} from '@/features/prayer/domain/zoned-date';
import { useNow } from '@/hooks/use-now';
import { useSettings } from '@/state/settings-store';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

const MODES: CalendarMode[] = ['hijri', 'gregorian'];

export default function CalendarScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const now = useNow();
  const language = useSettings((s) => s.language);
  const location = useSettings((s) => s.location);
  const adjustment = useSettings((s) => s.hijriAdjustment);
  const withHijri = useMemo(() => hijriSupported(), []);

  // Without a saved location, today is the phone's, as on Home.
  const today = calendarDateIn(now, location?.timeZone ?? deviceTimeZone());
  const todayKey = dateKey(today);
  const [mode, setMode] = useState<CalendarMode>(withHijri ? 'hijri' : 'gregorian');
  /**
   * A day in the month shown; null follows today. Paging anchors on the middle
   * of the month, so a change of the Hijri adjustment or of the calendar
   * keeps showing about the same days.
   */
  const [anchor, setAnchor] = useState<CalendarDate | null>(null);
  const show = (target: { start: CalendarDate }) => setAnchor(addDays(target.start, 14));

  // About 30 cached Intl calls: cheap enough for each render, which comes once a minute.
  const month = monthOf(anchor ?? today, mode, adjustment);
  const showsToday = month.days.some((d) => d.key === todayKey);

  return (
    <Screen edges={HEADER_EDGES}>
      {withHijri ? (
        <View accessibilityRole="radiogroup" accessibilityLabel={t('calendar.mode')}>
          <View style={[styles.modes, { backgroundColor: colors.surface2 }]}>
            {MODES.map((m) => {
              const selected = m === mode;
              return (
                <Pressable
                  key={m}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => setMode(m)}
                  style={[styles.mode, selected && { backgroundColor: colors.accent }]}
                >
                  <AppText color={selected ? 'onAccent' : 'ink'}>{t(`calendar.${m}`)}</AppText>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.header}>
        <StepButton
          icon="chevronStart"
          label={t('calendar.previous')}
          onPress={() => show(previousMonth(month, adjustment))}
        />
        <View style={styles.titles}>
          <AppText variant="heading" accessibilityRole="header" style={styles.center}>
            {monthLabel(month.start, month.mode, adjustment, language)}
          </AppText>
          {withHijri ? (
            <AppText variant="small" color="muted" style={styles.center}>
              {otherMonthsLabel(month, adjustment, language)}
            </AppText>
          ) : null}
        </View>
        <StepButton
          icon="chevronEnd"
          label={t('calendar.next')}
          onPress={() => show(nextMonth(month, adjustment))}
        />
      </View>

      <MonthGrid month={month} todayKey={todayKey} adjustment={adjustment} language={language} />

      {showsToday ? null : (
        <Button label={t('calendar.today')} kind="secondary" onPress={() => setAnchor(null)} />
      )}

      {withHijri ? (
        <Card>
          <AppText variant="small" color="muted">
            {t('calendar.note')}
          </AppText>
          <Button
            label={t('calendar.adjust')}
            kind="secondary"
            onPress={() => router.push('/prayer-settings')}
          />
        </Card>
      ) : null}
    </Screen>
  );
}

function StepButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.step,
        { backgroundColor: colors.surface2, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={I18nManager.isRTL ? styles.flip : undefined}>
        <Icon name={icon} color={colors.ink} size={22} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  modes: { flexDirection: 'row', borderRadius: radius.pill, padding: 4, gap: 4 },
  mode: {
    flex: 1,
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  titles: { flex: 1, alignItems: 'center' },
  center: { textAlign: 'center' },
  step: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flip: { transform: [{ scaleX: -1 }] },
});
