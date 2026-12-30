import { Pressable, StyleSheet } from 'react-native';

import { touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { Icon, type IconName } from './icons';

/** A round button that is only an icon, named for screen readers by its label. */
export function IconButton({
  icon,
  label,
  disabled = false,
  plain = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  disabled?: boolean;
  /** Without the round ground, as in a screen's header. */
  plain?: boolean;
  onPress(): void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: plain ? undefined : colors.surface2,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <Icon name={icon} color={colors.ink} size={22} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: touchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
