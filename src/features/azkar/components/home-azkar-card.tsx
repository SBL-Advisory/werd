import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';
import type { PrayerDay } from '@/features/prayer/domain/schedule';
import { addDays } from '@/features/prayer/domain/zoned-date';
import { useCalculationSettings } from '@/features/prayer/use-prayer-day';
import { useSettings } from '@/state/settings-store';
import { space } from '@/theme/theme';

import { DAILY_LISTS } from '../domain/lists';
import { suggestList } from '../domain/suggestion';
import { useListsProgress } from '../use-azkar';
import { ListRow } from './list-row';

/**
 * The azkar on the home screen: the list the time of day calls for, or the
 * daily lists when no time fits or there is no location. Every list stays one
 * tap away through the Azkar tab.
 */
export function HomeAzkarCard({ now, day }: { now: Date; day: PrayerDay | null }) {
  const { t } = useTranslation();
  const location = useSettings((s) => s.location);
  const settings = useCalculationSettings();
  const progress = useListsProgress(DAILY_LISTS);

  const tomorrow = useMemo(
    () => (location && day ? adhanProvider.daily(location, addDays(day.date, 1), settings) : null),
    [location, day, settings],
  );
  const suggestion = day && tomorrow ? suggestList(now, day.schedule, tomorrow) : null;

  const detail = (id: string) => {
    const { done, total } = progress[id] ?? { done: 0, total: 0 };
    if (total === 0) return undefined;
    return done === total ? t('azkar.allDone') : t('azkar.progress', { done, total });
  };
  const open = (id: string) => router.push({ pathname: '/azkar/[list]', params: { list: id } });
  const shown = suggestion ? [suggestion.list] : DAILY_LISTS;

  return (
    <View style={styles.card}>
      <AppText variant="heading" accessibilityRole="header">
        {suggestion ? t(`homeAzkar.now.${suggestion.moment}`) : t('homeAzkar.choose')}
      </AppText>
      {shown.map((id) => (
        <ListRow
          key={id}
          icon="azkar"
          title={t(`azkar.lists.${id}`)}
          detail={detail(id)}
          progress={progress[id]}
          onPress={() => open(id)}
        />
      ))}
      {suggestion ? (
        <ListRow title={t('homeAzkar.allLists')} onPress={() => router.navigate('/azkar')} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ card: { gap: space.sm } });
