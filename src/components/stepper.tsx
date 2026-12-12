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
  /**
   * The new value, and the step taken (-1 or +1). A caller that saves slowly
   * can apply the step to its latest value, so quick taps all count.
   */
  onChange: (value: number, step: number) => void;
  /** Names the setting for screen readers when the label alone is ambiguous. Defaults to the label. */
  name?: string;
  /** Without its own border, for use inside another card. */
  bare?: boolean;
};

/** A labelled whole-number setting with minus and plus buttons. */
export function Stepper({ label, value, min, max, display, onChange, name, bare }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const step = (delta: number) => {
    const next = Math.max(min, Math.min(max, value + delta));
    if (next !== value) onChange(next, delta);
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

  const a11yName = name ?? label;
  return (
    <View
      style={[
        styles.row,
        bare ? styles.bare : { backgroundColor: colors.surface, borderColor: colors.line },
      ]}
      accessibilityLabel={`${a11yName}: ${display}`}
    >
      <AppText style={styles.label}>{label}</AppText>
      {button(-1, '−', t('prayerSettings.decrease', { name: a11yName }), value <= min)}
      <AppText variant="heading" style={styles.value}>
        {display}
      </AppText>
      {button(1, '+', t('prayerSettings.increase', { name: a11yName }), value >= max)}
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
  bare: { borderWidth: 0, paddingHorizontal: 0 },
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
