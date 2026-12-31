import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { formatGregorian, formatHijri } from '@/features/prayer/domain/format';
import type { CalendarDate } from '@/features/prayer/domain/zoned-date';
import { listSeparator } from '@/i18n/punctuation';
import type { Language } from '@/state/settings-types';
import { radius, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { weekdayNames, type CalendarMonth, type MonthDay } from '../domain/month';

type Props = {
  month: CalendarMonth;
  /** The key of today's date, highlighted when it is in the month. */
  todayKey: string;
  adjustment: number;
  language: Language;
  /** The key of the day whose prayer times are shown below, outlined. */
  chosenKey: string;
  /** Chooses a day. Without it the days cannot be pressed. */
  onChoose?: (date: CalendarDate) => void;
};

const NO_BREAK_SPACE = '\u00a0';

/** The most weeks a month can touch. */
const WEEKS = 6;

/**
 * A month as weeks from Sunday. Rows run in the layout direction, so the grid
 * reads right to left in Arabic by itself. Each day shows its number in the
 * grid's calendar and, small under it, in the other; a first of the other
 * calendar's month is marked in bold, in the accent colour. Today is filled, and
 * the chosen day has an outline. There is always room for six weeks, so that nothing
 * below moves when another month, or the Hijri adjustment, takes one more or less.
 */
export function MonthGrid({ month, todayKey, adjustment, language, chosenKey, onChoose }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const weekdays = useMemo(() => weekdayNames(language), [language]);
  const weeks = useMemo(() => {
    const cells: (MonthDay | null)[] = [
      ...Array<null>(month.leadingBlanks).fill(null),
      ...month.days,
    ];
    while (cells.length < WEEKS * 7) cells.push(null);
    return Array.from({ length: WEEKS }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  }, [month]);

  return (
    <View style={styles.grid}>
      <View
        style={styles.row}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {weekdays.map((name) => (
          <AppText
            key={name}
            variant="label"
            color="muted"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.weekday}
          >
            {name}
          </AppText>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={styles.row}>
          {week.map((cell, d) => {
            if (!cell) return <Blank key={d} withOther={month.days[0]?.other != null} />;
            const today = cell.key === todayKey;
            const hijri = formatHijri(cell.date, adjustment, language);
            const label = [
              today ? t('calendar.todayMark') : null,
              formatGregorian(cell.date, language),
              hijri,
            ]
              .filter(Boolean)
              .join(listSeparator(language));
            const otherFirst = cell.other === 1;
            const numbers = (
              <>
                <AppText variant="body" color={today ? 'onAccent' : 'ink'} style={styles.day}>
                  {cell.day}
                </AppText>
                {cell.other !== null ? (
                  <AppText
                    variant="label"
                    color={today ? 'onAccent' : otherFirst ? 'accent' : 'muted'}
                    style={otherFirst ? styles.first : undefined}
                  >
                    {cell.other}
                  </AppText>
                ) : null}
              </>
            );
            const ground = today && { backgroundColor: colors.accent };
            if (!onChoose) {
              return (
                <View
                  key={cell.key}
                  accessible
                  accessibilityLabel={label}
                  style={[styles.cell, ground]}
                >
                  {numbers}
                </View>
              );
            }
            const chosen = cell.key === chosenKey;
            return (
              <Pressable
                key={cell.key}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityHint={t('calendar.dayHint')}
                accessibilityState={{ selected: chosen }}
                onPress={() => onChoose(cell.date)}
                // The space between two days belongs to the nearer one.
                hitSlop={2}
                style={({ pressed }) => [
                  styles.cell,
                  ground,
                  chosen && { borderColor: colors.accent },
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                {numbers}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** A place without a day, as high as one at any text size. */
function Blank({ withOther }: { withOther: boolean }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.cell}
    >
      <AppText>{NO_BREAK_SPACE}</AppText>
      {withOther ? <AppText variant="label">{NO_BREAK_SPACE}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 4 },
  row: { flexDirection: 'row', gap: 4 },
  weekday: { flex: 1, textAlign: 'center' },
  cell: {
    flex: 1,
    minHeight: touchTarget + 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    // Always there, so that choosing a day moves nothing.
    borderWidth: 2,
    borderColor: 'transparent',
  },
  day: { textAlign: 'center' },
  first: { fontWeight: '600' },
});
