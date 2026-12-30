import { Pressable, StyleSheet, View } from 'react-native';

import { radius, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { AppText } from './app-text';

type Props<T extends string> = {
  /** Names the choice for screen readers. */
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange(value: T): void;
};

const INSET = 4;

/**
 * A single choice among a few short options, side by side: the chosen one is
 * the filled pill. Each option is touched over the full height of the track;
 * the pill is drawn inside it.
 */
export function Segmented<T extends string>({ label, options, value, onChange }: Props<T>) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.track, { backgroundColor: colors.surface2 }]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option.value)}
            style={styles.option}
          >
            {({ pressed }) => (
              <View
                // Android leaves out a view that draws nothing, and makes it
                // without its rounded corners once it gets a background.
                collapsable={false}
                style={[
                  styles.pill,
                  selected && { backgroundColor: colors.accent },
                  { opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <AppText
                  variant="small"
                  color={selected ? 'onAccent' : 'ink'}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[styles.text, selected && styles.selected]}
                >
                  {option.label}
                </AppText>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: radius.pill },
  option: { flex: 1, minHeight: touchTarget, padding: INSET },
  pill: {
    flex: 1,
    borderRadius: radius.pill - INSET,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { textAlign: 'center' },
  selected: { fontWeight: '500' },
});
