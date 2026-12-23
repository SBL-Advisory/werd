import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { listSeparator } from '@/i18n/punctuation';
import { useSettings } from '@/state/settings-store';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { AppText } from './app-text';
import { Icon, type IconName } from './icons';

type Props = {
  title: string;
  detail?: string;
  icon: IconName;
  onPress(): void;
  /** Shown under the text, such as a row of beads. */
  children?: ReactNode;
};

/** A half-width card that opens something, with its icon set in a bead. */
export function Tile({ title, detail, icon, onPress, children }: Props) {
  const { colors } = useTheme();
  const separator = listSeparator(useSettings((s) => s.language));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}${separator}${detail}` : title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={[styles.bead, { backgroundColor: colors.surface2 }]}>
        <Icon name={icon} color={colors.accent} size={20} />
      </View>
      <View>
        <AppText variant="heading">{title}</AppText>
        {detail ? (
          <AppText variant="small" color="muted">
            {detail}
          </AppText>
        ) : null}
      </View>
      {children}
    </Pressable>
  );
}

const BEAD = 40;

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minHeight: touchTarget * 2,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.lg,
    gap: space.sm,
  },
  bead: {
    width: BEAD,
    height: BEAD,
    borderRadius: BEAD / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
