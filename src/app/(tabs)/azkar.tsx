import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BeadRow } from '@/components/bead-row';
import { Screen, TAB_EDGES } from '@/components/screen';
import { Section } from '@/components/section';
import { Tile } from '@/components/tile';
import { ContentBanner } from '@/features/azkar/components/content-banner';
import { ListRow } from '@/features/azkar/components/list-row';
import { DAILY_LISTS, FAVORITES, MY_WERD } from '@/features/azkar/domain/lists';
import { useListsProgress } from '@/features/azkar/use-azkar';
import { useAzkarSuggestion } from '@/features/azkar/use-suggestion';
import { usePrayerDay } from '@/features/prayer/use-prayer-day';
import { useNow } from '@/hooks/use-now';
import { listSeparator } from '@/i18n/punctuation';
import { useSettings } from '@/state/settings-store';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';
import { fonts } from '@/theme/typography';

const LISTS = [...DAILY_LISTS, MY_WERD] as const;

export default function AzkarScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const separator = listSeparator(useSettings((s) => s.language));
  const now = useNow();
  const suggestion = useAzkarSuggestion(now, usePrayerDay(now));
  const progress = useListsProgress(LISTS);
  const detail = (id: string) => {
    const { done, total } = progress[id] ?? { done: 0, total: 0 };
    if (total === 0) return undefined;
    return done === total ? t('azkar.allDone') : t('azkar.progress', { done, total });
  };
  const open = (id: string) => router.push({ pathname: '/azkar/[list]', params: { list: id } });
  const werd = progress[MY_WERD] ?? { done: 0, total: 0 };
  const werdDetail = detail(MY_WERD) ?? t('azkar.myWerdEmpty');

  return (
    <Screen edges={TAB_EDGES}>
      <AppText variant="title" accessibilityRole="header">
        {t('azkar.title')}
      </AppText>
      <ContentBanner />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[t('azkar.lists.my-werd'), t('azkar.myWerdBody'), werdDetail].join(
          separator,
        )}
        onPress={() => open(MY_WERD)}
        style={({ pressed }) => [
          styles.hero,
          { backgroundColor: colors.accent, opacity: pressed ? 0.9 : 1 },
        ]}
      >
        <View>
          <AppText color="onAccent" style={styles.heroTitle}>
            {t('azkar.lists.my-werd')}
          </AppText>
          <AppText variant="small" color="onAccentMuted">
            {t('azkar.myWerdBody')}
          </AppText>
        </View>
        <BeadRow done={werd.done} total={werd.total} max={12} size={14} onAccent />
        <View style={styles.heroEnd}>
          <AppText variant="small" color="onAccentMuted" style={styles.heroDetail}>
            {werdDetail}
          </AppText>
          <View style={[styles.open, { backgroundColor: colors.onAccent }]}>
            <AppText variant="heading" color="accent">
              {t('azkar.open')}
            </AppText>
          </View>
        </View>
      </Pressable>

      <Section title={t('azkar.dailyLists')}>
        {DAILY_LISTS.map((id) => (
          <ListRow
            key={id}
            title={t(`azkar.lists.${id}`)}
            detail={detail(id)}
            progress={progress[id]}
            note={suggestion?.list === id ? t(`homeAzkar.now.${suggestion.moment}`) : undefined}
            onPress={() => open(id)}
          />
        ))}
      </Section>

      <View style={styles.tiles}>
        <Tile icon="star" title={t('azkar.lists.favorites')} onPress={() => open(FAVORITES)} />
        <Tile
          icon="library"
          title={t('azkar.library')}
          detail={t('azkar.libraryBody')}
          onPress={() => router.push('/library')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: space.xl, gap: space.lg },
  heroTitle: { fontFamily: fonts.heading, fontWeight: '600', fontSize: 26, lineHeight: 40 },
  heroEnd: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  heroDetail: { flex: 1 },
  open: {
    minHeight: touchTarget - 4,
    borderRadius: radius.pill,
    paddingHorizontal: space.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tiles: { flexDirection: 'row', gap: space.md },
});
