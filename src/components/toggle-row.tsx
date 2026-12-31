import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { AppText } from './app-text';

type Props = {
  label: string;
  detail?: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
  /** Further controls for this setting, shown in the same card below the switch. */
  children?: ReactNode;
};

/** An on/off setting. The whole row is the touch target. */
export function ToggleRow({ label, detail, value, disabled = false, onChange, children }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityHint={detail}
        accessibilityState={{ checked: value, disabled }}
        disabled={disabled}
        onPress={() => onChange(!value)}
        style={({ pressed }) => [styles.row, { opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }]}
      >
        <View style={styles.text}>
          <AppText>{label}</AppText>
          {detail ? (
            <AppText variant="small" color="muted">
              {detail}
            </AppText>
          ) : null}
        </View>
        <Switch
          value={value}
          disabled={disabled}
          onValueChange={onChange}
          trackColor={{ true: colors.accent, false: colors.line }}
          // Off, the track is almost as pale as the card, so the thumb has to be seen by itself.
          thumbColor={value ? colors.surface : colors.muted}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        />
      </Pressable>
      {children ? (
        <View style={[styles.children, { borderTopColor: colors.line }]}>{children}</View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, borderWidth: 1, paddingHorizontal: space.lg },
  row: {
    minHeight: touchTarget + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
  },
  text: { flex: 1 },
  children: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: space.sm,
    gap: space.xs,
  },
});
