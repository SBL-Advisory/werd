import {
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
} from 'react-native';

import type { Palette } from '@/theme/colors';
import { useTheme } from '@/theme/theme-provider';
import { inkRoom, type, type TypeVariant } from '@/theme/typography';

export type AppTextProps = TextProps & {
  variant?: TypeVariant;
  color?: keyof Palette;
};

type Styled = TextProps & { style: StyleProp<TextStyle> };

/** The app's text, in a type style and a colour of the theme, drawn by `WholeText`. */
export function AppText({ variant = 'body', color = 'ink', style, ...rest }: AppTextProps) {
  const { colors } = useTheme();
  // textAlign 'auto' follows the layout direction, so Arabic and English both align to the start.
  return (
    <WholeText
      {...rest}
      style={[type[variant], { color: colors[color], textAlign: 'auto' as const }, style]}
    />
  );
}

/**
 * Text whose style is complete, for a screen outside the theme. Arabic vowel
 * marks, dots and letter tails reach outside the line they belong to, and both
 * systems cut a text at the edges of its view, so this draws them whole without
 * moving anything.
 *
 * Two things belong on a View around the text, not in its style: a width limit
 * in percent, and any layout of a `selectable` text.
 */
export function WholeText(props: Styled) {
  if (Platform.OS === 'ios') return <RoomyText {...props} />;
  if (props.selectable) return <SelectableText {...props} />;
  // On Android `overflow: visible`, from the type styles, is enough for any other text.
  return <Text {...props} />;
}

/** iOS paints a text on a canvas the size of its view, so the view itself has to be larger. */
function RoomyText({ style, ...rest }: Styled) {
  const { fontScale } = useWindowDimensions();
  const flat = StyleSheet.flatten(style) ?? {};
  const { allowFontScaling, maxFontSizeMultiplier: most } = rest;
  // As React Native scales the text itself: a limit below 1 is no limit.
  const limited = most != null && most >= 1 ? Math.min(fontScale, most) : fontScale;
  return <Text {...rest} style={[flat, inkRoom(flat, allowFontScaling === false ? 1 : limited)]} />;
}

/**
 * Android always cuts selectable text, at the sides as well. So the text that is seen is a copy
 * drawn over the selectable one, which is there for touches, selecting and screen readers.
 *
 * The selectable text keeps its real colour, because the clipboard keeps colours: a clear one would
 * be pasted unseen. So the letters are drawn twice, which makes their edges a touch darker: seen on
 * a device only when enlarged. A nested text with no opacity does not hide it, as React Native puts
 * the colour on after the opacity.
 */
function SelectableText({ style, children, ...rest }: Styled) {
  return (
    <View>
      <Text {...rest} style={style}>
        {children}
      </Text>
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        style={styles.copy}
      >
        <Text
          allowFontScaling={rest.allowFontScaling}
          maxFontSizeMultiplier={rest.maxFontSizeMultiplier}
          numberOfLines={rest.numberOfLines}
          ellipsizeMode={rest.ellipsizeMode}
          style={style}
        >
          {children}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  copy: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 },
});
