import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icons';
import { formatGregorian, formatHijri } from '@/features/prayer/domain/format';
import type { CalendarDate } from '@/features/prayer/domain/zoned-date';
import { listSeparator } from '@/i18n/punctuation';
import { useSettings } from '@/state/settings-store';
import { space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

/** A day in both calendars, which opens the calendar. */
export function CalendarLink({ date }: { date: CalendarDate }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);
  const adjustment = useSettings((s) => s.hijriAdjustment);
  const text = [formatGregorian(date, language), formatHijri(date, adjustment, language)]
    .filter(Boolean)
    .join(listSeparator(language));
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint={t('calendar.open')}
      onPress={() => router.push('/calendar')}
      style={({ pressed }) => [styles.link, { opacity: pressed ? 0.7 : 1 }]}
    >
      <AppText color="muted" style={styles.text}>
        {text}
      </AppText>
      <Icon name="chevronEnd" color={colors.muted} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  text: { flexShrink: 1 },
});
