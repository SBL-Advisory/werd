import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { AppText } from './app-text';

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  /** The value as shown, such as "+2 min". */
  display: string;
  onChange: (value: number) => void;
};

/** A labelled whole-number setting with minus and plus buttons. */
export function Stepper({ label, value, min, max, display, onChange }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const step = (delta: number) => {
    const next = Math.max(min, Math.min(max, value + delta));
    if (next !== value) onChange(next);
  };

  const button = (delta: number, glyph: string, a11y: string, disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => step(delta)}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.surface2, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
    >
      <AppText variant="heading">{glyph}</AppText>
    </Pressable>
  );

  return (
    <View
      style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.line }]}
      accessibilityLabel={`${label}: ${display}`}
    >
      <AppText style={styles.label}>{label}</AppText>
      {button(-1, '−', t('prayerSettings.decrease', { name: label }), value <= min)}
      <AppText variant="heading" style={styles.value}>
        {display}
      </AppText>
      {button(1, '+', t('prayerSettings.increase', { name: label }), value >= max)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.xs,
  },
  label: { flex: 1 },
  value: { minWidth: 72, textAlign: 'center' },
  button: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
