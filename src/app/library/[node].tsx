import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { HEADER_EDGES, Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { ListRow } from '@/features/azkar/components/list-row';
import { azkarBundle } from '@/features/azkar/content';
import { findNode, libraryListId, nodeTitle } from '@/features/azkar/domain/lists';
import { useSettings } from '@/state/settings-store';

/**
 * A library section: its own azkar open in the reader, and its subsections
 * open the next level down.
 */
export default function LibraryNodeScreen() {
  const { t } = useTranslation();
  const { node: nodeId } = useLocalSearchParams<{ node: string }>();
  const language = useSettings((s) => s.language);
  const node = findNode(azkarBundle().library, nodeId ?? '');

  if (!node) {
    return (
      <Screen edges={HEADER_EDGES}>
        <Stack.Screen options={{ title: t('azkar.library') }} />
        <AppText color="muted">{t('azkar.empty')}</AppText>
      </Screen>
    );
  }

  return (
    <Screen edges={HEADER_EDGES}>
      <Stack.Screen options={{ title: nodeTitle(node, language) }} />
      {node.itemIds.length > 0 ? (
        <ListRow
          icon="azkar"
          title={nodeTitle(node, language)}
          detail={t('azkar.itemCount', { count: node.itemIds.length })}
          onPress={() =>
            router.push({ pathname: '/azkar/[list]', params: { list: libraryListId(node.id) } })
          }
        />
      ) : null}
      {node.children.length > 0 ? (
        <Section title={t('azkar.sections')}>
          {node.children.map((child) => (
            <ListRow
              key={child.id}
              title={nodeTitle(child, language)}
              onPress={() =>
                child.children.length === 0
                  ? router.push({
                      pathname: '/azkar/[list]',
                      params: { list: libraryListId(child.id) },
                    })
                  : router.push({ pathname: '/library/[node]', params: { node: child.id } })
              }
            />
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}
