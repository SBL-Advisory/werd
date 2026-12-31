import { useEffect, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Easing,
  I18nManager,
  Pressable,
  StyleSheet,
  useAnimatedValue,
  View,
  type HostInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { AppText } from '@/components/app-text';
import { beadFill } from '@/components/bead-fill';
import { Icon } from '@/components/icons';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';
import { fonts } from '@/theme/typography';

type Props = {
  /** The panel, to know where it is on the screen. */
  ref?: Ref<HostInstance>;
  count: number;
  target: number;
  /** Every tap, those after the last count too. */
  onCount(): void;
};

/** The most beads on the string; a longer count moves them in proportion. */
const MAX_BEADS = 33;
const MAX_BEAD = 14;
const MIN_BEAD = 5;
/** The space from one bead to the next. */
const BETWEEN = 2;
/** The clear thread between the beads counted and the beads to come. */
const GAP = 28;
const THREAD = 1.5;
const THREAD_HEIGHT = 24;

/**
 * The counter as a string of beads: every count slides one bead along the
 * thread, from the beads to come over to the beads counted. The whole panel
 * is the button.
 */
export function BeadCounter({ ref, count, target, onCount }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const [width, setWidth] = useState(0);
  const done = count >= target;
  // No more beads than the thread holds at their smallest with the gap left clear.
  const room = width > 0 ? Math.floor((width - GAP) / (MIN_BEAD + BETWEEN)) : MAX_BEADS;
  const { beads, filled } = beadFill(count, target, Math.max(1, Math.min(MAX_BEADS, room)));

  // One bead moves at a time: the one a count has just added. Anything else that
  // changes the string (a reset, a new width) redraws it without motion.
  const [last, setLast] = useState({ count, filled });
  const [moving, setMoving] = useState<number | null>(null);
  if (last.count !== count || last.filled !== filled) {
    setLast({ count, filled });
    setMoving(count === last.count + 1 && filled === last.filled + 1 ? filled - 1 : null);
  }

  const size = Math.max(
    MIN_BEAD,
    Math.min(MAX_BEAD, Math.floor((width - GAP) / Math.max(1, beads)) - BETWEEN),
  );
  const pitch = size + BETWEEN;
  // Distances from the start edge. A transform is not mirrored in right-to-left, so it is here.
  const way = I18nManager.isRTL ? -1 : 1;
  const counted = (i: number) => way * i * pitch;
  const waiting = (i: number) => way * (width - size - (beads - 1 - i) * pitch);

  const on = done ? colors.bead : colors.beadOnAccent;
  const off = done ? colors.thread : colors.threadOnAccent;
  const text = done ? 'liveText' : 'onAccent';
  const soft = done ? 'muted' : 'onAccentMuted';
  // With one count to make, the hint is the panel's only line.
  const quietHint = target > 1 && !done;

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={done ? t('azkar.done') : t('azkar.countA11y', { count, target })}
      // For screen readers only: taps go on arriving, so that the reader knows when they stop.
      accessibilityState={{ disabled: done }}
      onPress={onCount}
      style={({ pressed }) => [
        styles.panel,
        {
          backgroundColor: done ? colors.surface2 : colors.accent,
          opacity: pressed && !done ? 0.9 : 1,
        },
      ]}
    >
      <View style={styles.top}>
        {target > 1 ? (
          <View style={styles.figures}>
            <AppText color={text} style={styles.count}>
              {count}
            </AppText>
            <AppText variant="small" color={soft}>
              {t('azkar.ofTarget', { target })}
            </AppText>
          </View>
        ) : null}
        <View style={styles.hint}>
          {done ? <Icon name="check" color={colors.liveText} size={20} /> : null}
          <AppText variant={quietHint ? 'small' : 'heading'} color={quietHint ? soft : text}>
            {done ? t('azkar.done') : t('azkar.tapToCount')}
          </AppText>
        </View>
      </View>

      <View
        style={styles.string}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View style={[styles.thread, { backgroundColor: off }]} />
        {width > 0
          ? Array.from({ length: beads }, (_, i) => {
              const bead = [
                styles.bead,
                {
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  top: (THREAD_HEIGHT - size) / 2,
                  backgroundColor: i < filled ? on : off,
                },
              ];
              return i === moving && !reduce ? (
                <SlidingBead key={`slide:${i}`} from={waiting(i)} to={counted(i)} style={bead} />
              ) : (
                <View
                  key={i}
                  style={[
                    bead,
                    { transform: [{ translateX: i < filled ? counted(i) : waiting(i) }] },
                  ]}
                />
              );
            })
          : null}
      </View>
    </Pressable>
  );
}

/** A bead that starts where it waited and slides to where it rests. It is mounted anew for each count. */
function SlidingBead({
  from,
  to,
  style,
}: {
  from: number;
  to: number;
  style: StyleProp<ViewStyle>;
}) {
  const slide = useAnimatedValue(0);
  useEffect(() => {
    const motion = Animated.timing(slide, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    motion.start();
    return () => motion.stop();
  }, [slide]);
  return (
    <Animated.View
      style={[
        style,
        {
          transform: [
            { translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) },
          ],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  panel: {
    minHeight: touchTarget + 4,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    gap: space.sm,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: space.md,
  },
  figures: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  count: { fontFamily: fonts.heading, fontWeight: '600', fontSize: 40, lineHeight: 52 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  string: { height: THREAD_HEIGHT },
  thread: {
    position: 'absolute',
    top: (THREAD_HEIGHT - THREAD) / 2,
    start: 0,
    end: 0,
    height: THREAD,
  },
  bead: { position: 'absolute', start: 0 },
});
