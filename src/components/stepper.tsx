import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useSteppedValue } from '@/hooks/use-stepped-value';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { AppText } from './app-text';

type Props = {
  /** Names the setting this changes, unlike any other's. See `useSteppedValue`. */
  id: string;
  label: string;
  /** The saved value. */
  value: number;
  min: number;
  max: number;
  /** Goes on from the first value after the last, and back, as on a clock. */
  wrap?: boolean;
  /** A value as shown, such as "+2 min". */
  display(value: number): string;
  /** A value in full words for screen readers, where `display` shortens them. */
  spoken?(value: number): string;
  /**
   * Saves the new value and resolves to whether it was saved. Quick taps are saved together, so
   * this gets where they came to, not each step. It also tells the user when saving fails.
   */
  onChange(value: number): Promise<boolean>;
  /** Names the setting for screen readers when the label alone is ambiguous. Defaults to the label. */
  name?: string;
  /** Without its own border, for use inside another card. */
  bare?: boolean;
};

/**
 * Whether the window is wide enough for the label beside the buttons and the value. Measured with
 * the app's fonts for the longest values of every stepper in both languages: that takes up to
 * 186 dp of buttons and edges, and 168 dp of words times the text size.
 */
const fitsOneLine = (width: number, fontScale: number) => width >= 160 + 200 * fontScale;

/** How long after the last tap the value is read out, in milliseconds. */
export const SPEAK_PAUSE = 600;

/** Reads the value out once, a moment after the last of a run of taps. */
function useSpokenAfterTaps(spoken: string): () => void {
  const [taps, setTaps] = useState(0);
  useEffect(() => {
    if (taps === 0) return;
    const timer = setTimeout(() => {
      AccessibilityInfo.announceForAccessibility(spoken);
      setTaps(0);
    }, SPEAK_PAUSE);
    return () => clearTimeout(timer);
  }, [taps, spoken]);
  return () => setTaps((n) => n + 1);
}

/** A labelled whole-number setting with minus and plus buttons. */
export function Stepper({
  id,
  label,
  value: saved,
  min,
  max,
  wrap = false,
  display,
  spoken = display,
  onChange,
  name = label,
  bare,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const { value, step } = useSteppedValue({ id, value: saved, min, max, wrap, save: onChange });
  const words = spoken(value);
  const speak = useSpokenAfterTaps(words);

  const button = (delta: number, glyph: string, a11y: string, disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        if (step(delta)) speak();
      }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.surface2, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
    >
      <AppText variant="heading">{glyph}</AppText>
    </Pressable>
  );

  // By the size of the window and the text alone, so the row does not move as the value changes.
  const stacked = !fitsOneLine(width, fontScale);
  return (
    <View
      style={[
        styles.box,
        stacked ? styles.stacked : styles.row,
        bare ? styles.bare : { backgroundColor: colors.surface, borderColor: colors.line },
      ]}
    >
      <View style={!stacked && styles.label}>
        <AppText>{label}</AppText>
      </View>
      <View style={[styles.row, styles.buttons, !stacked && styles.controls]}>
        {button(-1, '−', t('prayerSettings.decrease', { name }), !wrap && value <= min)}
        <View style={stacked ? styles.wideValue : styles.value}>
          <AppText
            variant="heading" // Named here and not on the box around it, where TalkBack would stop as well.
            accessibilityLabel={`${name}: ${words}`}
            style={styles.valueText}
          >
            {display(value)}
          </AppText>
        </View>
        {button(1, '+', t('prayerSettings.increase', { name }), !wrap && value >= max)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.xs,
  },
  stacked: { paddingTop: space.sm },
  bare: { borderWidth: 0, paddingHorizontal: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // The least width is for a value longer than any there is now: it wraps instead of the label going.
  label: { flex: 1, minWidth: '19%' },
  buttons: { gap: space.xs },
  controls: { flexShrink: 1 },
  value: { flexShrink: 1 },
  wideValue: { flex: 1 },
  valueText: { minWidth: 72, textAlign: 'center' },
  button: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
