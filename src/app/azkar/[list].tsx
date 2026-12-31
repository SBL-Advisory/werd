import { router, Stack, useLocalSearchParams } from 'expo-router';
import { memo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { BeadRow } from '@/components/bead-row';
import { Icon, type IconName } from '@/components/icons';
import { showMessage } from '@/components/show-message';
import { useAzkar } from '@/features/azkar/azkar-store';
import { ContentBanner } from '@/features/azkar/components/content-banner';
import { AZKAR_TEXT_SIZES, azkarFontSize, ZikrCard } from '@/features/azkar/components/zikr-card';
import { azkarBundle } from '@/features/azkar/content';
import { FAVORITES, findNode, MY_WERD, nodeTitle } from '@/features/azkar/domain/lists';
import { roundId, type Round } from '@/features/azkar/domain/rounds';
import type { Zikr } from '@/features/azkar/domain/schema';
import { targetCount } from '@/features/azkar/domain/text';
import { useAzkarList, useZikrActions } from '@/features/azkar/use-azkar';
import { useOpenRound } from '@/features/azkar/use-rounds';
import { useScrollToNext } from '@/features/azkar/use-scroll-to-next';
import { useSteppedValue } from '@/hooks/use-stepped-value';
import { saveInTurn } from '@/state/save-in-turn';
import { useSettings } from '@/state/settings-store';
import { contentColumn, radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

/** The title of a list: a daily list, My Werd, favorites or a library section. */
function useListTitle(listId: string): string {
  const { t } = useTranslation();
  const language = useSettings((s) => s.language);
  if (listId.startsWith('library:')) {
    const node = findNode(azkarBundle().library, listId.slice(8));
    return node ? nodeTitle(node, language) : t('azkar.library');
  }
  return t(`azkar.lists.${listId}`, { defaultValue: t('azkar.title') });
}

/** `day` and `part` name a round, for a reminder that can come before it starts. */
export default function AzkarReader() {
  const {
    list = '',
    day,
    part,
  } = useLocalSearchParams<{
    list: string;
    day?: string;
    part?: string;
  }>();
  return <RoundReader key={[list, day, part].join('|')} listId={list} asked={{ day, part }} />;
}

function RoundReader(props: { listId: string; asked: { day?: string; part?: string } }) {
  const round = useOpenRound(props.listId, props.asked);
  // A new round starts at the top of the list.
  return <Reader key={roundId(round)} round={round} />;
}

function Reader({ round }: { round: Round }) {
  const { listId } = round;
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const title = useListTitle(listId);
  const { items, done, total } = useAzkarList(round);
  const actions = useZikrActions(round);
  const { list: listRef, scrollPast, ...scrolling } = useScrollToNext(items);
  const reset = useAzkar((s) => s.reset);
  const setSetting = useSettings((s) => s.setSetting);
  const textSize = useSteppedValue({
    id: 'azkarTextSize',
    value: useSettings((s) => s.azkarTextSize),
    min: 0,
    max: AZKAR_TEXT_SIZES.length - 1,
    save: (size) => saveInTurn(() => setSetting('azkarTextSize', size)),
  });
  const fontSize = azkarFontSize(textSize.value);

  const confirmReset = () =>
    Alert.alert(t('azkar.reset'), t('azkar.resetConfirm'), [
      { text: t('azkar.cancel'), style: 'cancel' },
      {
        text: t('azkar.reset'),
        style: 'destructive',
        onPress: () => {
          reset(round).catch(() => showMessage(t('azkar.actionFailed')));
        },
      },
    ]);

  // Each card reads its own state, so counting re-renders only the card tapped.
  const renderItem = useCallback(
    ({ item }: { item: Zikr }) => (
      <ReaderItem
        zikr={item}
        round={round}
        fontSize={fontSize}
        actions={actions}
        onDone={scrollPast}
      />
    ),
    [round, fontSize, actions, scrollPast],
  );

  const empty =
    listId === MY_WERD
      ? t('azkar.myWerdEmpty')
      : listId === FAVORITES
        ? t('azkar.favoritesEmpty')
        : t('azkar.empty');

  return (
    <>
      <Stack.Screen options={{ title }} />
      <FlatList
        ref={listRef}
        {...scrolling}
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}
        initialNumToRender={4}
        windowSize={7}
        ListHeaderComponent={
          <View style={styles.header}>
            <ContentBanner />
            <View style={styles.toolbar}>
              <AppText variant="small" color="muted" style={styles.progress}>
                {total > 0 && done === total
                  ? t('azkar.allDone')
                  : t('azkar.progress', { done, total })}
              </AppText>
              <ToolButton icon="refresh" label={t('azkar.reset')} onPress={confirmReset} />
              <ToolButton
                text={t('azkar.smallerShort')}
                label={t('azkar.smaller')}
                disabled={textSize.value <= 0}
                onPress={() => textSize.step(-1)}
              />
              <ToolButton
                text={t('azkar.largerShort')}
                label={t('azkar.larger')}
                disabled={textSize.value >= AZKAR_TEXT_SIZES.length - 1}
                onPress={() => textSize.step(1)}
              />
              {listId === MY_WERD ? (
                <ToolButton
                  text={t('azkar.edit')}
                  label={t('azkar.edit')}
                  onPress={() => router.push('/my-werd')}
                />
              ) : null}
            </View>
            <BeadRow done={done} total={total} />
          </View>
        }
        ListEmptyComponent={
          <AppText color="muted" style={styles.empty}>
            {empty}
          </AppText>
        }
      />
    </>
  );
}

const ReaderItem = memo(function ReaderItem({
  zikr,
  round,
  fontSize,
  actions,
  onDone,
}: {
  zikr: Zikr;
  round: Round;
  fontSize: number;
  actions: ReturnType<typeof useZikrActions>;
  /** The count that finishes the zikr was made. */
  onDone(id: string): void;
}) {
  const count = useAzkar((s) => s.progress[roundId(round)]?.[zikr.id] ?? 0);
  const favorite = useAzkar((s) => s.favorites.includes(zikr.id));
  const inWerd = useAzkar((s) => s.myWerd.includes(zikr.id));
  return (
    <ZikrCard
      zikr={zikr}
      count={count}
      target={targetCount(zikr)}
      fontSize={fontSize}
      favorite={favorite}
      inWerd={inWerd}
      onCount={() => {
        if (actions.count(zikr)) onDone(zikr.id);
      }}
      onFavorite={() => actions.favorite(zikr)}
      onWerd={() => actions.werd(zikr)}
      onCopy={() => actions.copy(zikr)}
      onShare={() => actions.share(zikr)}
    />
  );
});

function ToolButton({
  icon,
  text,
  label,
  disabled = false,
  onPress,
}: {
  icon?: IconName;
  text?: string;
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
        styles.tool,
        { backgroundColor: colors.surface2, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
    >
      {icon ? <Icon name={icon} color={colors.ink} size={20} /> : null}
      {text ? <AppText variant="small">{text}</AppText> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { ...contentColumn, padding: space.lg, gap: space.md },
  header: { gap: space.md },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  progress: { flex: 1 },
  tool: {
    minWidth: touchTarget,
    minHeight: touchTarget,
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { textAlign: 'center', paddingVertical: space.xxl },
});
