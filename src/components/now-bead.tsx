import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { Animated, Easing, StyleSheet, useAnimatedValue, View } from 'react-native';

import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/theme/theme-provider';

/** The halo's width for a bead of a given size. */
export const nowBeadHalo = (size: number) => Math.round(size * 2.6);

/**
 * The bead that marks now, in the live colour, with a halo that breathes out from it.
 * The halo keeps still when the phone asks for less motion, and while its tab
 * is not the one in view: the tabs stay mounted, and an endless animation
 * would keep the phone drawing frames nobody sees.
 */
export function NowBead({ size = 12 }: { size?: number }) {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const focused = useIsFocused();
  const pulse = useAnimatedValue(0);

  useEffect(() => {
    if (reduce || !focused) {
      pulse.setValue(0.4);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 2200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, focused, pulse]);

  const halo = nowBeadHalo(size);
  return (
    <View
      style={[styles.box, { width: halo, height: halo }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        style={[
          styles.halo,
          {
            width: halo,
            height: halo,
            borderRadius: halo / 2,
            backgroundColor: colors.bead,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0] }),
            transform: [
              { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) },
            ],
          },
        ]}
      />
      <View
        style={{
          width: size + 4,
          height: size + 4,
          borderRadius: (size + 4) / 2,
          borderWidth: 2,
          borderColor: colors.bg,
          backgroundColor: colors.bead,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute' },
});
