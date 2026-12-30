import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icons';
import { HEADER_EDGES, Screen } from '@/components/screen';
import { useAzkar } from '@/features/azkar/azkar-store';
import { SourceText } from '@/features/azkar/components/source-text';
import { azkarBundle } from '@/features/azkar/content';
import { itemIndex } from '@/features/azkar/domain/lists';
import { displayParts } from '@/features/azkar/domain/text';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

/** Larger text would break many words in the middle: the buttons leave the preview a short line. */
const MAX_PREVIEW_SCALE = 1.5;

/** The wording of a zikr, cut to three lines on screen, to tell the items apart. */
function preview(id: string): string {
  const zikr = itemIndex(azkarBundle()).get(id);
  if (!zikr) return id;
  return displayParts(zikr).find((p) => p.kind === 'wording')?.text ?? zikr.arabic;
}

/** Reorder and remove the items of My Werd. Items are added from their cards. */
export default function MyWerdScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const myWerd = useAzkar((s) => s.myWerd);
  const setMyWerd = useAzkar((s) => s.setMyWerd);
  const known = itemIndex(azkarBundle());
  const ids = myWerd.filter((id) => known.has(id));

  const save = (next: string[]) => {
    setMyWerd(next).catch(() => Alert.alert(t('azkar.actionFailed')));
  };
  const move = (index: number, by: number) => {
    const next = [...ids];
    const [item] = next.splice(index, 1);
    if (item === undefined) return;
    next.splice(index + by, 0, item);
    save(next);
  };

  return (
    <Screen edges={HEADER_EDGES}>
      {ids.length === 0 ? <AppText color="muted">{t('azkar.myWerdEmpty')}</AppText> : null}
      {ids.map((id, index) => (
        <View
          key={id}
          style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.line }]}
        >
          <SourceText
            variant="body"
            maxScale={MAX_PREVIEW_SCALE}
            style={styles.text}
            numberOfLines={3}
          >
            {preview(id)}
          </SourceText>
          <RowButton
            icon="chevronUp"
            label={t('azkar.moveUp')}
            disabled={index === 0}
            onPress={() => move(index, -1)}
          />
          <RowButton
            icon="chevronDown"
            label={t('azkar.moveDown')}
            disabled={index === ids.length - 1}
            onPress={() => move(index, 1)}
          />
          <RowButton
            icon="close"
            label={t('azkar.remove')}
            onPress={() => save(ids.filter((other) => other !== id))}
          />
        </View>
      ))}
    </Screen>
  );
}

function RowButton({
  icon,
  label,
  disabled = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  disabled?: boolean;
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
        { backgroundColor: colors.surface2, opacity: disabled ? 0.35 : pressed ? 0.7 : 1 },
      ]}
    >
      <Icon name={icon} color={colors.ink} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  text: { flex: 1 },
  button: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
