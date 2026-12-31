import { Pressable, StyleSheet, View } from 'react-native';

import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { AppText } from './app-text';

type Props = {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  /** While another choice is being made. */
  disabled?: boolean;
  /** Without its own border, for use inside another card. */
  bare?: boolean;
};

/** One choice in a single-choice list. */
export function OptionRow({ label, detail, selected, onPress, disabled = false, bare }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        bare
          ? styles.bare
          : {
              backgroundColor: colors.surface,
              borderColor: selected ? colors.accent : colors.line,
            },
        { opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
      ]}
    >
      <View style={[styles.dot, { borderColor: selected ? colors.accent : colors.muted }]}>
        {selected ? <View style={[styles.dotFill, { backgroundColor: colors.accent }]} /> : null}
      </View>
      <View style={styles.text}>
        <AppText variant="body">{label}</AppText>
        {detail ? (
          <AppText variant="label" color="accent">
            {detail}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  bare: { borderWidth: 0, paddingHorizontal: 0, minHeight: touchTarget },
  dot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotFill: { width: 10, height: 10, borderRadius: 5 },
  text: { flex: 1 },
});
