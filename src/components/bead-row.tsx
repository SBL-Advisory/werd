import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme-provider';

import { beadFill } from './bead-fill';

type Props = {
  done: number;
  total: number;
  /** The most beads the row holds; a longer count fills them in proportion. */
  max?: number;
  /** The width of one bead. */
  size?: number;
  /** Drawn on the accent, such as inside the next-prayer card. */
  onAccent?: boolean;
};

const THREAD = 1.5;

/**
 * Progress as beads on a thread: the counted ones filled from the start. It
 * is decoration: the same count is always written out next to it.
 */
export function BeadRow({ done, total, max = 24, size = 8, onAccent = false }: Props) {
  const { colors } = useTheme();
  const { beads, filled } = beadFill(done, total, max);
  if (beads === 0) return null;
  const on = onAccent ? colors.beadOnAccent : colors.bead;
  const off = onAccent ? colors.threadOnAccent : colors.thread;
  return (
    <View
      style={[styles.row, { height: size }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.thread, { top: (size - THREAD) / 2, backgroundColor: off }]} />
      {Array.from({ length: beads }, (_, i) => (
        <View
          key={i}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: i < filled ? on : off,
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // One bead alone sits at the start, like the first of a row.
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  thread: { position: 'absolute', start: 0, end: 0, height: THREAD },
});
