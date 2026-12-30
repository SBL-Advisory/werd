import { useMemo, type PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { AppText } from '@/components/app-text';
import { BeadRow } from '@/components/bead-row';
import { Icon } from '@/components/icons';
import { NowBead, nowBeadHalo } from '@/components/now-bead';
import { listSeparator } from '@/i18n/punctuation';
import { useSettings } from '@/state/settings-store';
import type { PrayerName } from '@/state/settings-types';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';
import { fonts } from '@/theme/typography';

import { formatTime } from '../domain/format';
import type { PrayerTime } from '../domain/prayer-calculation';
import type { UpcomingPrayer } from '../domain/schedule';
import { threadRows } from '../domain/thread';
import { useCountdown } from '../use-countdown';

type Props = {
  times: PrayerTime[];
  next: UpcomingPrayer | null;
  /** The prayer the day is in, for how far along the way to the next one it is. */
  previous: UpcomingPrayer | null;
  now: Date;
  timeZone: string;
  /** Which prayers alert, shown as a bell; omitted while notifications are off. */
  alerts?: Record<PrayerName, boolean>;
  /** Opens the alerts' settings. While bells are shown, every prayer can be pressed. */
  onAlertPress(): void;
};

/** The width of the column the beads and their thread run down. */
const COLUMN = 32;
const THREAD = 1.5;
const PRAYER_BEAD = 16;
const SUNRISE_BEAD = 10;
const NOW_BEAD = 10;
/** Beads on the way from the last prayer to the next one. */
const WAY_BEADS = 18;

/**
 * The day's times down a thread, a bead for each: filled once its time has
 * come, hollow while it is ahead. Now has its own live bead where it falls,
 * and the next prayer is the card set into the thread.
 */
export function PrayerThread({
  times,
  next,
  previous,
  now,
  timeZone,
  alerts,
  onAlertPress,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);
  const rows = useMemo(() => threadRows(times, next, now), [times, next, now]);
  const separator = listSeparator(language);
  const alertLabel = (prayer: PrayerName) =>
    alerts
      ? `${separator}${t(alerts[prayer] ? 'notifications.alertOn' : 'notifications.alertOff')}`
      : '';
  // Without a bell nothing on the row speaks of alerts, so it is not a button.
  const onPress = alerts ? onAlertPress : undefined;

  return (
    <View>
      {rows.map((row, index) => {
        const thread = (
          <>
            {index > 0 ? (
              <View style={[styles.thread, styles.above, { backgroundColor: colors.thread }]} />
            ) : null}
            {index < rows.length - 1 ? (
              <View style={[styles.thread, styles.below, { backgroundColor: colors.thread }]} />
            ) : null}
          </>
        );

        if (row.kind === 'now') {
          return (
            <View key="now" style={styles.nowRow}>
              <View style={styles.column}>
                {thread}
                <NowBead size={NOW_BEAD} />
              </View>
              <AppText variant="small" color="liveText" style={styles.strong}>
                {t('prayer.nowAt', { time: formatTime(now, timeZone, language) })}
              </AppText>
            </View>
          );
        }

        if (row.kind === 'next') {
          return (
            <NextCard
              key="next"
              prayer={row.prayer}
              time={row.time}
              from={previous?.time ?? null}
              now={now}
              timeZone={timeZone}
              alert={alerts ? alerts[row.prayer] : null}
              alertLabel={alertLabel(row.prayer)}
              onPress={onPress}
            />
          );
        }

        const name = t(`prayers.${row.prayer}`);
        const time = row.time ? formatTime(row.time, timeZone, language) : t('prayer.unavailable');
        const size = row.prayer === 'sunrise' ? SUNRISE_BEAD : PRAYER_BEAD;
        const ink = row.passed ? 'muted' : 'ink';
        return (
          <PrayerBox
            key={row.prayer}
            label={`${name}${separator}${time}${alertLabel(row.prayer)}`}
            onPress={onPress}
            style={styles.row}
          >
            <View style={styles.column}>
              {thread}
              <View
                style={{
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  borderWidth: 2,
                  borderColor: row.passed ? colors.muted : colors.ink,
                  backgroundColor: row.passed ? colors.muted : colors.bg,
                }}
              />
            </View>
            <AppText color={ink} style={styles.name}>
              {name}
            </AppText>
            <AppText variant="heading" color={ink}>
              {time}
            </AppText>
            {alerts ? (
              <Icon
                name={alerts[row.prayer] ? 'bell' : 'bellOff'}
                size={18}
                color={alerts[row.prayer] && !row.passed ? colors.ink : colors.muted}
              />
            ) : null}
          </PrayerBox>
        );
      })}
    </View>
  );
}

/** One prayer, read out as a whole; a button when there is something to open. */
function PrayerBox({
  label,
  onPress,
  style,
  children,
}: PropsWithChildren<{ label: string; onPress?: () => void; style: ViewStyle[] | ViewStyle }>) {
  const { t } = useTranslation();
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} style={style}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t('notifications.openSettings')}
      onPress={onPress}
      style={({ pressed }) => [style, { opacity: pressed ? 0.7 : 1 }]}
    >
      {children}
    </Pressable>
  );
}

/** The next prayer, set into the thread as the accent card. */
function NextCard({
  prayer,
  time,
  from,
  now,
  timeZone,
  alert,
  alertLabel,
  onPress,
}: {
  prayer: PrayerName;
  time: Date;
  from: Date | null;
  now: Date;
  timeZone: string;
  alert: boolean | null;
  alertLabel: string;
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);
  const countdown = useCountdown(time, now);
  const name = t(`prayers.${prayer}`);
  const clock = formatTime(time, timeZone, language);
  // In whole minutes, so the row is never full before the time comes.
  const minutes = (later: Date, earlier: Date) =>
    Math.floor((later.getTime() - earlier.getTime()) / 60_000);
  const whole = from ? minutes(time, from) : 0;
  const gone = from ? minutes(now, from) : 0;

  return (
    <PrayerBox
      label={`${t('prayer.nextAt', { prayer: name, time: clock, duration: countdown.words })}${alertLabel}`}
      onPress={onPress}
      style={[styles.card, { backgroundColor: colors.accent }]}
    >
      <View style={styles.cardTop}>
        <AppText variant="small" color="onAccentMuted" style={styles.name}>
          {t('prayer.next')} · {t('prayer.inShort', { duration: countdown.short })}
        </AppText>
        {alert === null ? null : (
          <Icon name={alert ? 'bell' : 'bellOff'} size={18} color={colors.onAccent} />
        )}
      </View>
      <View style={styles.cardMain}>
        <AppText color="onAccent" style={styles.figure}>
          {name}
        </AppText>
        <AppText color="onAccent" style={styles.figure}>
          {clock}
        </AppText>
      </View>
      <BeadRow done={gone} total={whole} max={WAY_BEADS} size={8} onAccent />
    </PrayerBox>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingEnd: space.sm,
  },
  nowRow: {
    minHeight: nowBeadHalo(NOW_BEAD) + space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  // As tall as its row, so the thread meets the rows above and below.
  column: {
    width: COLUMN,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thread: { position: 'absolute', width: THREAD, height: '50%' },
  above: { top: 0 },
  below: { bottom: 0 },
  name: { flex: 1 },
  strong: { fontWeight: '600' },
  card: {
    borderRadius: radius.lg,
    paddingHorizontal: space.xl,
    paddingVertical: space.lg,
    gap: space.sm,
    marginVertical: space.xs,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  cardMain: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: space.md,
  },
  figure: { fontFamily: fonts.heading, fontWeight: '600', fontSize: 30, lineHeight: 44 },
});
