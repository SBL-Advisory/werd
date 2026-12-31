import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type LayoutRectangle,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { AppText } from '@/components/app-text';
import { IconButton } from '@/components/icon-button';
import { HEADER_EDGES, Screen, screenContent } from '@/components/screen';
import { showMessage } from '@/components/show-message';
import { askToRemove } from '@/features/azkar/ask-to-remove';
import { useAzkar } from '@/features/azkar/azkar-store';
import { OpenLibrary } from '@/features/azkar/components/open-library';
import { SourceText } from '@/features/azkar/components/source-text';
import { azkarBundle } from '@/features/azkar/content';
import { itemIndex } from '@/features/azkar/domain/lists';
import { displayParts } from '@/features/azkar/domain/text';
import { listSeparator } from '@/i18n/punctuation';
import { useSettings } from '@/state/settings-store';
import { contentColumn, radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

/** The preview only tells the azkar apart, and larger text would leave little of it in three lines. */
const MAX_PREVIEW_SCALE = 1.5;

/** The wording of a zikr, cut to three lines on screen, to tell the items apart. */
function preview(id: string): string {
  const zikr = itemIndex(azkarBundle()).get(id);
  if (!zikr) return id;
  return displayParts(zikr).find((p) => p.kind === 'wording')?.text ?? zikr.arabic;
}

/**
 * Reorder and remove the items of My Werd. Items are added from their cards. A
 * tap chooses a row, and the buttons at the bottom act on it, so they stay
 * under the finger while the row moves.
 */
export default function MyWerdScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const separator = listSeparator(useSettings((s) => s.language));
  const myWerd = useAzkar((s) => s.myWerd);
  const setMyWerd = useAzkar((s) => s.setMyWerd);
  const [chosen, setChosen] = useState<string | null>(null);
  const { scroller, scrolling, rowMoved } = useRowInView(chosen);
  const known = itemIndex(azkarBundle());
  const ids = myWerd.filter((id) => known.has(id));
  const total = ids.length;
  const index = chosen === null ? -1 : ids.indexOf(chosen);

  const save = (next: string[]) => {
    setMyWerd(next).catch(() => showMessage(t('azkar.actionFailed')));
  };
  const move = (from: number, by: number) => {
    const next = [...ids];
    const [item] = next.splice(from, 1);
    if (item === undefined) return;
    next.splice(from + by, 0, item);
    setChosen(item);
    save(next);
    AccessibilityInfo.announceForAccessibility(t('azkar.moved', { number: from + by + 1, total }));
  };
  const remove = (from: number) =>
    askToRemove(
      t('azkar.removeFromWerd'),
      t('azkar.removeWerdNumber', { number: from + 1 }),
      () => {
        setChosen(null);
        save(useAzkar.getState().myWerd.filter((id) => id !== ids[from]));
        AccessibilityInfo.announceForAccessibility(t('azkar.removed', { number: from + 1 }));
      },
    );
  /** The same three on each row: with a screen reader the buttons are a whole list away. */
  const rowActions = (i: number) => [
    ...(i > 0 ? [{ name: 'moveUp', label: t('azkar.moveUp') }] : []),
    ...(i < total - 1 ? [{ name: 'moveDown', label: t('azkar.moveDown') }] : []),
    { name: 'remove', label: t('azkar.remove') },
  ];
  const act = (i: number, name: string) => {
    if (name === 'moveUp') move(i, -1);
    else if (name === 'moveDown') move(i, 1);
    else if (name === 'remove') remove(i);
  };

  if (total === 0) {
    return (
      <Screen edges={HEADER_EDGES}>
        <AppText color="muted">{t('azkar.myWerdEmpty')}</AppText>
        <OpenLibrary />
      </Screen>
    );
  }

  const place = index < 0 ? null : t('azkar.position', { number: index + 1, total });
  /** Says which zikr a button acts on. */
  const named = (action: string) => [action, place].filter(Boolean).join(separator);

  return (
    <Screen edges={HEADER_EDGES} bare>
      <ScrollView ref={scroller} {...scrolling} contentContainerStyle={screenContent}>
        {ids.map((id, i) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityState={{ selected: id === chosen }}
            accessibilityActions={rowActions(i)}
            onAccessibilityAction={(event) => act(i, event.nativeEvent.actionName)}
            onPress={() => setChosen(id === chosen ? null : id)}
            onLayout={(event) => rowMoved(id, event.nativeEvent.layout)}
            style={[
              styles.row,
              {
                backgroundColor: id === chosen ? colors.surface2 : colors.surface,
                borderColor: id === chosen ? colors.accent : colors.line,
              },
            ]}
          >
            <AppText color="muted">{i + 1}</AppText>
            <SourceText
              variant="body"
              maxScale={MAX_PREVIEW_SCALE}
              style={styles.text}
              numberOfLines={3}
            >
              {preview(id)}
            </SourceText>
          </Pressable>
        ))}
      </ScrollView>
      <View style={[styles.bar, { borderTopColor: colors.line }]}>
        <View style={styles.buttons}>
          <AppText variant="small" color="muted" style={styles.text}>
            {place ?? t('azkar.choose')}
          </AppText>
          <IconButton
            icon="chevronUp"
            label={named(t('azkar.moveUp'))}
            disabled={index <= 0}
            onPress={() => move(index, -1)}
          />
          <IconButton
            icon="chevronDown"
            label={named(t('azkar.moveDown'))}
            disabled={index < 0 || index === total - 1}
            onPress={() => move(index, 1)}
          />
          <IconButton
            icon="close"
            label={named(t('azkar.remove'))}
            disabled={index < 0}
            onPress={() => remove(index)}
          />
        </View>
      </View>
    </Screen>
  );
}

/** Keeps the chosen row on the screen while it is moved up or down the list. */
function useRowInView(chosen: string | null) {
  const scroller = useRef<ScrollViewInstance>(null);
  const view = useRef({ top: 0, height: 0 });
  const rowMoved = (id: string, { y, height }: LayoutRectangle) => {
    const { top, height: seen } = view.current;
    if (id !== chosen || seen === 0) return;
    const above = y - space.lg;
    const below = y + height + space.lg - seen;
    if (above < top) scroller.current?.scrollTo({ y: Math.max(0, above) });
    else if (below > top) scroller.current?.scrollTo({ y: below });
  };
  const scrolling = {
    scrollEventThrottle: 32,
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      view.current.top = event.nativeEvent.contentOffset.y;
    },
    onLayout: (event: LayoutChangeEvent) => {
      view.current.height = event.nativeEvent.layout.height;
    },
  };
  return { scroller, scrolling, rowMoved };
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: touchTarget,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  text: { flex: 1 },
  bar: { borderTopWidth: StyleSheet.hairlineWidth },
  buttons: {
    ...contentColumn,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingVertical: space.sm,
  },
});
