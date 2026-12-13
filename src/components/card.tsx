import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { radius, space } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

export function Card({ children }: PropsWithChildren) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.md, padding: space.lg, gap: space.sm },
});
