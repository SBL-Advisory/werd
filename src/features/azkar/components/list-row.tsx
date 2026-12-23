import { I18nManager, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BeadRow } from '@/components/bead-row';
import { Icon, type IconName } from '@/components/icons';
import { listSeparator } from '@/i18n/punctuation';
import { useSettings } from '@/state/settings-store';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

type Props = {
  title: string;
  detail?: string;
  icon?: IconName;
  /** Items finished out of all items, shown as a row of beads under the title. */
  progress?: { done: number; total: number };
  /** Why this is the row of the moment. It gets an edge in the live colour and this line above its title. */
  note?: string;
  /** A row that leaves the app is a link, with a hint saying where it goes. */
  role?: 'button' | 'link';
  hint?: string;
  onPress(): void;
};

/** A row that opens a list or a library section. */
export function ListRow({
  title,
  detail,
  icon,
  progress,
  note,
  role = 'button',
  hint,
  onPress,
}: Props) {
  const { colors } = useTheme();
  const separator = listSeparator(useSettings((s) => s.language));
  const finished = !!progress && progress.total > 0 && progress.done >= progress.total;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityHint={hint}
      accessibilityLabel={[note, title, detail].filter(Boolean).join(separator)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: colors.surface,
          borderColor: note ? colors.bead : colors.line,
          opacity: pressed ? 0.85 : 1,
        },
        note ? styles.marked : null,
      ]}
    >
      {icon ? <Icon name={icon} color={colors.accent} size={22} /> : null}
      <View style={styles.text}>
        {note ? (
          <AppText variant="label" color="liveText" style={styles.strong}>
            {note}
          </AppText>
        ) : null}
        <AppText variant="body">{title}</AppText>
        {detail ? (
          <View style={styles.detail}>
            {finished ? <Icon name="check" color={colors.liveText} size={16} /> : null}
            <AppText variant="small" color={finished ? 'liveText' : 'muted'}>
              {detail}
            </AppText>
          </View>
        ) : null}
        {progress && progress.total > 0 ? (
          <View style={styles.beads}>
            <BeadRow done={progress.done} total={progress.total} />
          </View>
        ) : null}
      </View>
      <View style={I18nManager.isRTL ? styles.flip : undefined}>
        <Icon name="chevronEnd" color={colors.muted} size={20} />
      </View>
    </Pressable>
  );
}

const MARKED_BORDER = 2;

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  // The thicker edge takes its width from the padding, so marked rows line up with the others.
  marked: {
    borderWidth: MARKED_BORDER,
    paddingHorizontal: space.lg - (MARKED_BORDER - 1),
    paddingVertical: space.md - (MARKED_BORDER - 1),
  },
  text: { flex: 1, gap: 2 },
  detail: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  beads: { marginTop: space.xs },
  strong: { fontWeight: '600' },
  flip: { transform: [{ scaleX: -1 }] },
});
