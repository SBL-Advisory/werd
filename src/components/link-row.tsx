import { Pressable, StyleSheet, View } from 'react-native';

import { listSeparator } from '@/i18n/punctuation';
import { useSettings } from '@/state/settings-store';
import { space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { AppText } from './app-text';
import { Icon } from './icons';

type Props = {
  label: string;
  /** The current choice, shown at the end of the row. */
  value: string;
  /** Read out instead of `label` where the label alone does not say what it is for. */
  name?: string;
  onPress(): void;
};

/** A setting inside a card whose choices are on a screen of their own. */
export function LinkRow({ label, value, name = label, onPress }: Props) {
  const { colors } = useTheme();
  const separator = listSeparator(useSettings((s) => s.language));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}${separator}${value}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={styles.label}>
        <AppText>{label}</AppText>
      </View>
      <View style={styles.value}>
        <AppText variant="small" color="muted" numberOfLines={1}>
          {value}
        </AppText>
      </View>
      <Icon name="chevronEnd" color={colors.muted} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md },
  // The label keeps its width, so its words stay whole, and the value is the one that is shortened.
  label: { maxWidth: '60%' },
  value: { flexShrink: 1, maxWidth: '75%', marginStart: 'auto' },
});
