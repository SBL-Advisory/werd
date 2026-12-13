import { Text, type TextProps } from 'react-native';

import type { Palette } from '@/theme/colors';
import { useTheme } from '@/theme/theme-provider';
import { type, type TypeVariant } from '@/theme/typography';

type Props = TextProps & {
  variant?: TypeVariant;
  color?: keyof Palette;
};

export function AppText({ variant = 'body', color = 'ink', style, ...rest }: Props) {
  const { colors } = useTheme();
  // textAlign 'auto' follows the layout direction, so Arabic and English both align to the start.
  return (
    <Text {...rest} style={[type[variant], { color: colors[color], textAlign: 'auto' }, style]} />
  );
}
