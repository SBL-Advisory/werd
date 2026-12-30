import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { formatGregorian, formatHijri } from '@/features/prayer/domain/format';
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
};

/**
 * A month as weeks from Sunday. Rows run in the layout direction, so the grid
 * reads right to left in Arabic by itself. Each day shows its number in the
 * grid's calendar and, small under it, in the other; a first of the other
 * calendar's month is marked in bold, in the accent colour.
 */
export function MonthGrid({ month, todayKey, adjustment, language }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const weekdays = useMemo(() => weekdayNames(language), [language]);
  const weeks = useMemo(() => {
    const cells: (MonthDay | null)[] = [
      ...Array<null>(month.leadingBlanks).fill(null),
      ...month.days,
    ];
    while (cells.length % 7) cells.push(null);
    return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  }, [month]);

  return (
    <View style={styles.grid}>
      <View style={styles.row} importantForAccessibility="no-hide-descendants">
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
            if (!cell) return <View key={d} style={styles.cell} />;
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
            return (
              <View
                key={cell.key}
                accessible
                accessibilityLabel={label}
                style={[styles.cell, today && { backgroundColor: colors.accent }]}
              >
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
              </View>
            );
          })}
        </View>
      ))}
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
    paddingVertical: 2,
  },
  day: { textAlign: 'center' },
  first: { fontWeight: '600' },
});
