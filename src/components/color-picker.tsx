import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { APP_COLORS, type AppColor } from '@/theme/app-color';
import { APP_PALETTES } from '@/theme/palettes';
import { space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

type Props = { label: string; value: AppColor; onChange(color: AppColor): void };

/** The colours to choose from, a swatch for each. The chosen one has a ring around it. */
export function ColorPicker({ label, value, onChange }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.swatches}>
      {APP_COLORS.map((color) => {
        const selected = color === value;
        return (
          <Pressable
            key={color}
            accessibilityRole="radio"
            accessibilityLabel={t(`settings.colors.${color}`)}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(color)}
            style={({ pressed }) => [
              styles.swatch,
              { borderColor: selected ? colors.ink : 'transparent' },
              { opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <View
              style={[
                styles.fill,
                // Not the line colour: in dark mode the deep swatches and that edge are lost on the card.
                { backgroundColor: APP_PALETTES[color].light.accent, borderColor: colors.muted },
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const RING = 3;
const SWATCH = touchTarget + 2 * RING;
const FILL = touchTarget - 6;

const styles = StyleSheet.create({
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: SWATCH / 2,
    borderWidth: RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { width: FILL, height: FILL, borderRadius: FILL / 2, borderWidth: 1 },
});
