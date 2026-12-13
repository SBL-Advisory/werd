import { I18nManager, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icons';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

type Props = {
  title: string;
  detail?: string;
  icon?: IconName;
  /** Items finished out of all items, shown as a bar under the title. */
  progress?: { done: number; total: number };
  /** A row that leaves the app is a link, with a hint saying where it goes. */
  role?: 'button' | 'link';
  hint?: string;
  onPress(): void;
};

/** A row that opens a list or a library section. */
export function ListRow({ title, detail, icon, progress, role = 'button', hint, onPress }: Props) {
  const { colors } = useTheme();
  const share = progress && progress.total > 0 ? progress.done / progress.total : 0;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityHint={hint}
      accessibilityLabel={detail ? `${title}, ${detail}` : title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      {icon ? <Icon name={icon} color={colors.accent} size={22} /> : null}
      <View style={styles.text}>
        <AppText variant="body">{title}</AppText>
        {detail ? (
          <AppText variant="small" color={share === 1 ? 'accent' : 'muted'}>
            {detail}
          </AppText>
        ) : null}
        {progress && progress.total > 0 ? (
          <View style={[styles.track, { backgroundColor: colors.surface2 }]}>
            <View
              style={[styles.fill, { backgroundColor: colors.accent, width: `${share * 100}%` }]}
            />
          </View>
        ) : null}
      </View>
      <View style={I18nManager.isRTL ? styles.flip : undefined}>
        <Icon name="chevronEnd" color={colors.muted} size={20} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget + 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  text: { flex: 1, gap: 2 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: space.xs },
  fill: { height: 4, borderRadius: 2 },
  flip: { transform: [{ scaleX: -1 }] },
});
