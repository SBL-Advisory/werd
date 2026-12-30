import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { IconButton } from '@/components/icon-button';
import { HEADER_EDGES, Screen } from '@/components/screen';
import { DayTimes } from '@/features/calendar/components/day-times';
import { HijriStepper } from '@/features/calendar/components/hijri-stepper';
import { MonthGrid } from '@/features/calendar/components/month-grid';
import {
  hijriSupported,
  monthLabel,
  monthOf,
  nextMonth,
  otherMonthsLabel,
  previousMonth,
  type CalendarMode,
  type CalendarMonth,
} from '@/features/calendar/domain/month';
import { deviceTimeZone } from '@/features/location/device-location';
import {
  addDays,
  calendarDateIn,
  dateKey,
  type CalendarDate,
} from '@/features/prayer/domain/zoned-date';
import { useNow } from '@/hooks/use-now';
import { useReveal } from '@/hooks/use-reveal';
import { adjustmentText } from '@/i18n/numbers';
import { useSettings } from '@/state/settings-store';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

const MODES: CalendarMode[] = ['hijri', 'gregorian'];

export default function CalendarScreen() {
  const { t } = useTranslation();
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
  /** The day whose prayer times are shown; null follows today. */
  const [chosen, setChosen] = useState<CalendarDate | null>(null);
  const day = chosen ?? today;
  const dayKey = dateKey(day);
  const { page, part } = useReveal(chosen && dayKey);

  /** Says which month came up: the screen reader stays on the button that was pressed. */
  const announce = ({ start }: CalendarMonth) =>
    AccessibilityInfo.announceForAccessibility(monthLabel(start, mode, adjustment, language));
  const show = (target: CalendarMonth) => {
    setAnchor(addDays(target.start, 14));
    announce(target);
  };
  const backToToday = () => {
    setAnchor(null);
    setChosen(null);
    announce(monthOf(today, mode, adjustment));
  };

  // About 30 cached Intl calls: cheap enough for each render, which comes once a minute.
  const month = monthOf(anchor ?? today, mode, adjustment);
  const shows = (key: string) => month.days.some((d) => d.key === key);

  return (
    <Screen edges={HEADER_EDGES} scrollRef={page}>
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
        <IconButton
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
        <IconButton
          icon="chevronEnd"
          label={t('calendar.next')}
          onPress={() => show(nextMonth(month, adjustment))}
        />
      </View>

      <MonthGrid
        month={month}
        todayKey={todayKey}
        adjustment={adjustment}
        language={language}
        chosenKey={dayKey}
        onChoose={location ? setChosen : undefined}
      />

      {shows(todayKey) ? null : (
        <Button label={t('calendar.today')} kind="secondary" onPress={backToToday} />
      )}

      {location ? (
        <View ref={part} collapsable={false} style={styles.times}>
          <AppText variant="small" color="muted">
            {t('calendar.chooseDay')}
          </AppText>
          {/* Not while another month is shown: the times would be of a day that is not in view. */}
          {shows(dayKey) ? (
            <DayTimes date={day} isToday={dayKey === todayKey} location={location} />
          ) : null}
        </View>
      ) : null}

      {withHijri ? (
        <Card>
          <AppText variant="small" color="muted">
            {t('calendar.note')}
          </AppText>
          <HijriStepper bare />
          {/* Keeps its place while there is nothing to say, so that the buttons stay under the finger. */}
          <View
            accessibilityElementsHidden={adjustment === 0}
            importantForAccessibility={adjustment === 0 ? 'no-hide-descendants' : 'auto'}
            style={adjustment === 0 ? styles.unseen : undefined}
          >
            <AppText variant="small">
              {t('calendar.moved', {
                days: t('prayerSettings.days', { value: adjustmentText(adjustment, language) }),
              })}
            </AppText>
          </View>
        </Card>
      ) : null}
    </Screen>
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
  times: { gap: space.sm },
  unseen: { opacity: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  titles: { flex: 1, alignItems: 'center' },
  center: { textAlign: 'center' },
});
