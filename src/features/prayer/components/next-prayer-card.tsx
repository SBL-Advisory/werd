import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { durationShort, durationWords } from '@/i18n/numbers';
import { useSettings } from '@/state/settings-store';
import { radius, space } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { formatTime } from '../domain/format';
import { secondsUntil, splitDuration, type UpcomingPrayer } from '../domain/schedule';

type Props = {
  next: UpcomingPrayer;
  now: Date;
  timeZone: string;
  /** Shown under the countdown, such as the place name. */
  footnote?: string;
};

/** The accent card with the next prayer, its time and how long until it. */
export function NextPrayerCard({ next, now, timeZone, footnote }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);

  // Rounded up, as countdowns are read: 30 seconds left is "1 min". The screen
  // refreshes on each whole minute, when the rounded value changes.
  const minutesLeft = Math.ceil(secondsUntil(next.time, now) / 60);
  const { hours, minutes } = splitDuration(minutesLeft * 60);
  const name = t(`prayers.${next.prayer}`);
  const time = formatTime(next.time, timeZone, language);
  const shortLeft =
    minutesLeft === 0 ? t('prayer.lessThanMinute') : durationShort(hours, minutes, language);
  const wordsLeft =
    minutesLeft === 0 ? t('prayer.lessThanMinute') : durationWords(hours, minutes, language);

  return (
    <View
      accessible
      accessibilityLabel={t('prayer.nextAt', { prayer: name, time, duration: wordsLeft })}
      style={[styles.card, { backgroundColor: colors.accent }]}
    >
      <View style={[styles.frame, { borderColor: colors.onAccent }]} />
      <AppText variant="label" color="onAccent" style={styles.soft}>
        {t('prayer.next')}
      </AppText>
      <View style={styles.row}>
        <AppText variant="title" color="onAccent">
          {name}
        </AppText>
        <AppText variant="title" color="onAccent">
          {time}
        </AppText>
      </View>
      <AppText variant="body" color="onAccent">
        {t('prayer.inShort', { duration: shortLeft })}
      </AppText>
      {footnote ? (
        <AppText variant="small" color="onAccent" style={styles.soft}>
          {footnote}
        </AppText>
      ) : null}
    </View>
  );
}

const FRAME_INSET = 5;

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, padding: space.lg, gap: space.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  // A fine line set just inside the edge, like the stringing around an inlay.
  frame: {
    position: 'absolute',
    top: FRAME_INSET,
    bottom: FRAME_INSET,
    start: FRAME_INSET,
    end: FRAME_INSET,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radius.md - FRAME_INSET,
    opacity: 0.4,
    pointerEvents: 'none',
  },
  soft: { opacity: 0.85 },
});
