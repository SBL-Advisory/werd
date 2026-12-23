import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { I18nManager, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BeadRow } from '@/components/bead-row';
import { Icon } from '@/components/icons';
import { Tile } from '@/components/tile';
import type { PrayerDay } from '@/features/prayer/domain/schedule';
import { listSeparator } from '@/i18n/punctuation';
import { useSettings } from '@/state/settings-store';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';
import { fonts } from '@/theme/typography';

import { DAILY_LISTS, MY_WERD } from '../domain/lists';
import { useListsProgress } from '../use-azkar';
import { useAzkarSuggestion } from '../use-suggestion';
import { ListRow } from './list-row';

const LISTS = [...DAILY_LISTS, MY_WERD] as const;

/**
 * The azkar on the home screen: the list the time of day calls for as the
 * accent card, or the daily lists when no time fits or there is no location.
 * My Werd and every other list stay one tap away in the tiles below.
 */
export function HomeAzkarCard({ now, day }: { now: Date; day: PrayerDay | null }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const separator = listSeparator(useSettings((s) => s.language));
  const progress = useListsProgress(LISTS);
  const suggestion = useAzkarSuggestion(now, day);

  const detail = (id: string) => {
    const { done, total } = progress[id] ?? { done: 0, total: 0 };
    if (total === 0) return undefined;
    return done === total ? t('azkar.allDone') : t('azkar.progress', { done, total });
  };
  const open = (id: string) => router.push({ pathname: '/azkar/[list]', params: { list: id } });
  const suggested = suggestion ? (progress[suggestion.list] ?? { done: 0, total: 0 }) : null;

  return (
    <View style={styles.block}>
      {suggestion && suggested ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[
            t(`homeAzkar.now.${suggestion.moment}`),
            t(`azkar.lists.${suggestion.list}`),
            detail(suggestion.list),
          ]
            .filter(Boolean)
            .join(separator)}
          onPress={() => open(suggestion.list)}
          style={({ pressed }) => [
            styles.card,
            { backgroundColor: colors.accent, opacity: pressed ? 0.9 : 1 },
          ]}
        >
          <View style={styles.cardText}>
            <AppText variant="small" color="onAccentMuted">
              {t(`homeAzkar.now.${suggestion.moment}`)}
            </AppText>
            <AppText color="onAccent" style={styles.listName}>
              {t(`azkar.lists.${suggestion.list}`)}
            </AppText>
          </View>
          <BeadRow done={suggested.done} total={suggested.total} max={20} size={9} onAccent />
          <View style={styles.cardEnd}>
            <AppText variant="small" color="onAccentMuted" style={styles.cardDetail}>
              {detail(suggestion.list) ?? ''}
            </AppText>
            <View
              style={[
                styles.arrow,
                { backgroundColor: colors.onAccent },
                I18nManager.isRTL ? styles.flip : null,
              ]}
            >
              <Icon name="arrowEnd" color={colors.accent} size={20} />
            </View>
          </View>
        </Pressable>
      ) : (
        <>
          <AppText variant="heading" accessibilityRole="header">
            {t('homeAzkar.choose')}
          </AppText>
          {DAILY_LISTS.map((id) => (
            <ListRow
              key={id}
              title={t(`azkar.lists.${id}`)}
              detail={detail(id)}
              progress={progress[id]}
              onPress={() => open(id)}
            />
          ))}
        </>
      )}
      <View style={styles.tiles}>
        <Tile
          icon="plus"
          title={t('azkar.lists.my-werd')}
          detail={detail(MY_WERD)}
          onPress={() => open(MY_WERD)}
        >
          {progress[MY_WERD] ? (
            <BeadRow done={progress[MY_WERD].done} total={progress[MY_WERD].total} max={12} />
          ) : null}
        </Tile>
        <Tile
          icon="azkar"
          title={t('homeAzkar.allLists')}
          onPress={() => router.navigate('/azkar')}
        />
      </View>
    </View>
  );
}

const ARROW = touchTarget - 4;

const styles = StyleSheet.create({
  block: { gap: space.md },
  card: { borderRadius: radius.lg, padding: space.xl, gap: space.md },
  cardText: { gap: 2 },
  listName: { fontFamily: fonts.heading, fontWeight: '600', fontSize: 24, lineHeight: 38 },
  cardEnd: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  cardDetail: { flex: 1 },
  arrow: {
    width: ARROW,
    height: ARROW,
    borderRadius: ARROW / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flip: { transform: [{ scaleX: -1 }] },
  tiles: { flexDirection: 'row', gap: space.md },
});
