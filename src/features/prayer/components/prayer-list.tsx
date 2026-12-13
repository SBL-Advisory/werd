import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icons';
import { useSettings } from '@/state/settings-store';
import type { PrayerName } from '@/state/settings-types';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { formatTime } from '../domain/format';
import type { PrayerTime } from '../domain/prayer-calculation';

type Props = {
  times: PrayerTime[];
  /** The prayer to highlight, when it is one of these times. */
  next: { prayer: PrayerName; time: Date } | null;
  timeZone: string;
  /** A row of five without sunrise, as on Home, or the full list of six. */
  compact?: boolean;
  /** Which prayers alert, shown as a bell in the full list; omitted while notifications are off. */
  alerts?: Record<PrayerName, boolean>;
};

function isNext(time: PrayerTime, next: Props['next']): boolean {
  return (
    !!next &&
    !!time.time &&
    time.prayer === next.prayer &&
    time.time.getTime() === next.time.getTime()
  );
}

export function PrayerList({ times, next, timeZone, compact = false, alerts }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);
  const shown = compact ? times.filter((p) => p.prayer !== 'sunrise') : times;
  // Five cells share one row, so with large system text each name and time
  // shrinks to fit its cell instead of wrapping.
  const fit = compact ? ({ numberOfLines: 1, adjustsFontSizeToFit: true } as const) : null;

  return (
    <View
      style={[
        compact ? styles.strip : styles.list,
        { backgroundColor: colors.surface, borderColor: colors.line },
      ]}
    >
      {shown.map((p) => {
        const highlighted = isNext(p, next);
        const name = t(`prayers.${p.prayer}`);
        const time = p.time ? formatTime(p.time, timeZone, language) : t('prayer.unavailable');
        const ink = highlighted ? 'onAccent' : p.prayer === 'sunrise' ? 'muted' : 'ink';
        const alert = compact || !alerts ? null : alerts[p.prayer];
        const separator = language === 'ar' ? '، ' : ', ';
        const alertLabel =
          alert === null
            ? ''
            : `${separator}${t(alert ? 'notifications.alertOn' : 'notifications.alertOff')}`;
        return (
          <View
            key={p.prayer}
            accessible
            accessibilityLabel={`${name}${separator}${time}${alertLabel}`}
            accessibilityState={{ selected: highlighted }}
            style={[
              compact ? styles.cell : styles.row,
              highlighted ? { backgroundColor: colors.accent } : null,
            ]}
          >
            <AppText variant={compact ? 'small' : 'body'} color={ink} {...fit}>
              {name}
            </AppText>
            <View style={compact ? null : styles.end}>
              <AppText variant={compact ? 'small' : 'heading'} color={ink} {...fit}>
                {time}
              </AppText>
              {alert === null ? null : (
                <Icon
                  name={alert ? 'bell' : 'bellOff'}
                  size={18}
                  color={highlighted ? colors.onAccent : alert ? colors.ink : colors.muted}
                />
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 1, borderRadius: radius.md, padding: space.xs, gap: 2 },
  row: {
    minHeight: touchTarget + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
  },
  end: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  strip: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.xs,
    gap: space.xs,
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: space.sm,
    borderRadius: radius.sm,
  },
});
