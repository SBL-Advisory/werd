import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { Screen, TAB_EDGES } from '@/components/screen';
import { Section } from '@/components/section';
import { ContentBanner } from '@/features/azkar/components/content-banner';
import { ListRow } from '@/features/azkar/components/list-row';
import { DAILY_LISTS, FAVORITES, MY_WERD } from '@/features/azkar/domain/lists';
import { useListsProgress } from '@/features/azkar/use-azkar';

const LISTS = [...DAILY_LISTS, MY_WERD, FAVORITES] as const;

export default function AzkarScreen() {
  const { t } = useTranslation();
  const progress = useListsProgress(LISTS);
  const detail = (id: string) => {
    const { done, total } = progress[id] ?? { done: 0, total: 0 };
    if (total === 0) return undefined;
    return done === total ? t('azkar.allDone') : t('azkar.progress', { done, total });
  };
  const open = (id: string) => router.push({ pathname: '/azkar/[list]', params: { list: id } });

  return (
    <Screen edges={TAB_EDGES}>
      <AppText variant="title" accessibilityRole="header">
        {t('azkar.title')}
      </AppText>
      <ContentBanner />
      <Section title={t('azkar.dailyLists')}>
        {DAILY_LISTS.map((id) => (
          <ListRow
            key={id}
            title={t(`azkar.lists.${id}`)}
            detail={detail(id)}
            progress={progress[id]}
            onPress={() => open(id)}
          />
        ))}
      </Section>
      <Section title={t('azkar.lists.my-werd')} body={t('azkar.myWerdBody')}>
        <ListRow
          icon="plus"
          title={t('azkar.lists.my-werd')}
          detail={detail(MY_WERD)}
          progress={progress[MY_WERD]}
          onPress={() => open(MY_WERD)}
        />
        <ListRow icon="star" title={t('azkar.lists.favorites')} onPress={() => open(FAVORITES)} />
      </Section>
      <Section title={t('azkar.library')} body={t('azkar.libraryBody')}>
        <ListRow
          icon="library"
          title={t('azkar.library')}
          onPress={() => router.push('/library')}
        />
      </Section>
    </Screen>
  );
}
