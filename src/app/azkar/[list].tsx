import { router, Stack, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Vibration,
  View,
  type HostInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { BeadRow } from '@/components/bead-row';
import { IconButton } from '@/components/icon-button';
import { Icon, type IconName } from '@/components/icons';
import { showMessage } from '@/components/show-message';
import { lastCounted, useAzkar } from '@/features/azkar/azkar-store';
import { ContentBanner } from '@/features/azkar/components/content-banner';
import { OpenLibrary } from '@/features/azkar/components/open-library';
import {
  AZKAR_TEXT_SIZES,
  azkarFontSize,
  ZikrCard,
  type OpenParts,
} from '@/features/azkar/components/zikr-card';
import { azkarBundle } from '@/features/azkar/content';
import { FAVORITES, findNode, MY_WERD, nodeTitle } from '@/features/azkar/domain/lists';
import { roundId, type Round } from '@/features/azkar/domain/rounds';
import type { Zikr } from '@/features/azkar/domain/schema';
import { targetCount } from '@/features/azkar/domain/text';
import { useAzkarList, useZikrActions } from '@/features/azkar/use-azkar';
import { useCountersInView } from '@/features/azkar/use-counters-in-view';
import { useOpeningPlace } from '@/features/azkar/use-opening-place';
import { useOpenRound } from '@/features/azkar/use-rounds';
import { useScrollToNext } from '@/features/azkar/use-scroll-to-next';
import { useStayAwake } from '@/hooks/use-stay-awake';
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

/** How long the reader waits for the saved counts, which say where to open. It takes a moment. */
const LOAD_LIMIT = 500;

function RoundReader(props: { listId: string; asked: { day?: string; part?: string } }) {
  const round = useOpenRound(props.listId, props.asked);
  const loaded = useAzkar((s) => s.loaded);
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), LOAD_LIMIT);
    return () => clearTimeout(timer);
  }, []);
  const title = useListTitle(props.listId);
  // The azkar can be read without the counts, so they are not waited for any longer.
  if (!loaded && !late) return <Stack.Screen options={{ title }} />;
  // A new round starts at its own place in the list.
  return <Reader key={roundId(round)} round={round} title={title} />;
}

/** Long enough to be felt through a pocket or with the eyes closed. iOS has a length of its own. */
const VIBRATION_MS = 100;

function Reader({ round, title }: { round: Round; title: string }) {
  const { listId } = round;
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { items, counts, done, total } = useAzkarList(round);
  const actions = useZikrActions(round);
  const sayNext = useCallback(
    (index: number) =>
      AccessibilityInfo.announceForAccessibility(
        t('azkar.nextZikr', { number: index + 1, total: items.length }),
      ),
    [t, items.length],
  );
  const { finish, stay, hold, isExtraTap, isExtraTouch, show, scrolling } = useScrollToNext(
    items,
    sayNext,
  );
  const { area, counterDrawn, isInView } = useCountersInView();
  const { ready, placed, notMeasured, ...opening } = useOpeningPlace(scrolling.ref, items, counts);
  const touched = useStayAwake();
  // The parts left open, for cards that scroll far away and are drawn anew.
  const [openParts] = useState(() => new Map<string, OpenParts>());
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

  const count = useCallback(
    (zikr: Zikr) => {
      // A screen reader counts without a touch.
      touched();
      if (isExtraTap(zikr.id)) return;
      stay();
      if (!actions.count(zikr)) return;
      if (targetCount(zikr) > 1 && useSettings.getState().azkarVibration) {
        Vibration.vibrate(VIBRATION_MS);
      }
      finish(zikr.id);
    },
    [touched, isExtraTap, stay, actions, finish],
  );

  // Each card reads its own state, so counting re-renders only the card tapped.
  const renderItem = useCallback(
    ({ item, index }: { item: Zikr; index: number }) => (
      <ReaderItem
        zikr={item}
        heading={t('azkar.position', { number: index + 1, total: items.length })}
        round={round}
        fontSize={fontSize}
        actions={actions}
        openParts={openParts}
        onCount={count}
        onOther={stay}
        isExtraTouch={isExtraTouch}
        counterDrawn={counterDrawn}
      />
    ),
    [round, fontSize, actions, openParts, count, stay, isExtraTouch, counterDrawn, t, items.length],
  );

  const undone = useCallback(
    (id: string) => {
      const index = items.findIndex((item) => item.id === id);
      const zikr = items[index];
      if (!zikr) return;
      AccessibilityInfo.announceForAccessibility(
        t('azkar.undone', {
          number: index + 1,
          total: items.length,
          count: useAzkar.getState().progress[roundId(round)]?.[id] ?? 0,
          target: targetCount(zikr),
        }),
      );
      show(id, () => isInView(id));
    },
    [items, round, show, isInView, t],
  );
  // The same object at every count: a new one renders the header of every open screen again.
  const options = useMemo(
    () => ({
      title,
      headerRight: () => (
        <UndoButton round={round} items={items} ready={placed} onUndone={undone} />
      ),
    }),
    [title, round, items, placed, undone],
  );

  const empty =
    listId === MY_WERD
      ? t('azkar.myWerdEmpty')
      : listId === FAVORITES
        ? t('azkar.favoritesEmpty')
        : t('azkar.empty');

  return (
    <>
      <Stack.Screen options={options} />
      <View
        ref={area}
        style={[styles.fill, { backgroundColor: colors.bg }]}
        // What is not seen yet cannot be meant.
        pointerEvents={placed ? 'auto' : 'none'}
        onTouchStart={() => {
          touched();
          hold();
        }}
      >
        {ready ? (
          <FlatList
            {...scrolling}
            {...opening}
            onScrollToIndexFailed={(info) => {
              notMeasured();
              scrolling.onScrollToIndexFailed(info);
            }}
            data={items}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            style={placed ? null : styles.unseen}
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}
            windowSize={7}
            ListHeaderComponent={
              <View style={styles.header}>
                <ContentBanner />
                {total > 0 ? (
                  <>
                    <View style={styles.toolbar}>
                      <AppText variant="small" color="muted" style={styles.progress}>
                        {done === total ? t('azkar.allDone') : t('azkar.progress', { done, total })}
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
                  </>
                ) : null}
              </View>
            }
            ListEmptyComponent={
              <View style={styles.empty}>
                <AppText color="muted" style={styles.emptyText}>
                  {empty}
                </AppText>
                {listId === MY_WERD || listId === FAVORITES ? <OpenLibrary /> : null}
              </View>
            }
          />
        ) : null}
      </View>
    </>
  );
}

/**
 * Takes back the last count, one at each press. In the screen's header, where
 * a finger counting on the cards does not reach it and it never scrolls away.
 */
function UndoButton({
  round,
  items,
  ready,
  onUndone,
}: {
  round: Round;
  items: Zikr[];
  /** Not before the list stands where it opens: it could not go to the zikr. */
  ready: boolean;
  onUndone(id: string): void;
}) {
  const { t } = useTranslation();
  const ids = useMemo(() => items.map((item) => item.id), [items]);
  const possible = useAzkar((s) => lastCounted(s.counted[roundId(round)], ids) >= 0);
  const undo = useAzkar((s) => s.undo);
  if (ids.length === 0) return null;
  return (
    <IconButton
      icon="undo"
      label={t('azkar.undo')}
      plain
      disabled={!possible || !ready}
      onPress={() => {
        const id = undo(round, ids);
        if (id !== null) onUndone(id);
      }}
    />
  );
}

const ReaderItem = memo(function ReaderItem({
  zikr,
  heading,
  round,
  fontSize,
  actions,
  openParts,
  onCount,
  onOther,
  isExtraTouch,
  counterDrawn,
}: {
  zikr: Zikr;
  heading: string;
  round: Round;
  fontSize: number;
  actions: ReturnType<typeof useZikrActions>;
  openParts: Map<string, OpenParts>;
  onCount(zikr: Zikr): void;
  /** Something else than counting was done on the card. */
  onOther(): void;
  /** Whether a finger coming down on the card still counts the zikr before it. */
  isExtraTouch(id: string): boolean;
  counterDrawn(id: string, counter: HostInstance | null): void;
}) {
  const counterRef = useCallback(
    (counter: HostInstance | null) => counterDrawn(zikr.id, counter),
    [counterDrawn, zikr.id],
  );
  const count = useAzkar((s) => s.progress[roundId(round)]?.[zikr.id] ?? 0);
  const favorite = useAzkar((s) => s.favorites.includes(zikr.id));
  const inWerd = useAzkar((s) => s.myWerd.includes(zikr.id));
  const act = (action: (zikr: Zikr) => void) => () => {
    onOther();
    action(zikr);
  };
  return (
    // Takes such a touch away from whatever button is under it.
    <View onStartShouldSetResponderCapture={() => isExtraTouch(zikr.id)}>
      <ZikrCard
        zikr={zikr}
        counterRef={counterRef}
        heading={heading}
        count={count}
        target={targetCount(zikr)}
        fontSize={fontSize}
        favorite={favorite}
        inWerd={inWerd}
        open={openParts.get(zikr.id)}
        onOpen={(open) => {
          onOther();
          openParts.set(zikr.id, open);
        }}
        onCount={() => onCount(zikr)}
        onFavorite={act(actions.favorite)}
        onWerd={act(actions.werd)}
        onCopy={act(actions.copy)}
        onShare={act(actions.share)}
      />
    </View>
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
  fill: { flex: 1 },
  unseen: { opacity: 0 },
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
  empty: { alignItems: 'center', gap: space.lg, paddingVertical: space.xxl },
  emptyText: { textAlign: 'center' },
});
