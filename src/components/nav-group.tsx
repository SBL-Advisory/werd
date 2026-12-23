import { I18nManager, Pressable, StyleSheet, View } from 'react-native';

import { listSeparator } from '@/i18n/punctuation';
import { useSettings } from '@/state/settings-store';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { AppText } from './app-text';
import { Icon, type IconName } from './icons';

export type NavRow = {
  key: string;
  icon: IconName;
  title: string;
  detail?: string;
  onPress(): void;
};

const BEAD = 36;
const THREAD = 1.5;

/**
 * A card of rows that each open a screen. Every row's icon sits in a bead,
 * and one thread runs down through the beads of the card.
 */
export function NavGroup({ rows }: { rows: NavRow[] }) {
  const { colors } = useTheme();
  const separator = listSeparator(useSettings((s) => s.language));
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      {rows.map((row, index) => (
        <Pressable
          key={row.key}
          accessibilityRole="button"
          accessibilityLabel={row.detail ? `${row.title}${separator}${row.detail}` : row.title}
          onPress={row.onPress}
          style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
        >
          <View style={styles.beadColumn}>
            {index > 0 ? (
              <View style={[styles.thread, styles.above, { backgroundColor: colors.thread }]} />
            ) : null}
            {index < rows.length - 1 ? (
              <View style={[styles.thread, styles.below, { backgroundColor: colors.thread }]} />
            ) : null}
            <View
              style={[
                styles.bead,
                { backgroundColor: colors.surface2, borderColor: colors.surface },
              ]}
            >
              <Icon name={row.icon} color={colors.accent} size={18} />
            </View>
          </View>
          <View style={styles.text}>
            <AppText>{row.title}</AppText>
            {row.detail ? (
              <AppText variant="small" color="muted">
                {row.detail}
              </AppText>
            ) : null}
          </View>
          <View style={I18nManager.isRTL ? styles.flip : undefined}>
            <Icon name="chevronEnd" color={colors.muted} size={20} />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.lg },
  row: {
    minHeight: touchTarget + 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  // As tall as the row, so the thread reaches the rows above and below.
  beadColumn: {
    width: BEAD,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thread: { position: 'absolute', width: THREAD, height: '50%' },
  above: { top: 0 },
  below: { bottom: 0 },
  bead: {
    width: BEAD,
    height: BEAD,
    borderRadius: BEAD / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, paddingVertical: space.sm },
  flip: { transform: [{ scaleX: -1 }] },
});
