import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { HEADER_EDGES, Screen, screenContent } from '@/components/screen';
import { ListRow } from '@/features/azkar/components/list-row';
import { azkarBundle } from '@/features/azkar/content';
import { findNode, libraryListId, nodeTitle } from '@/features/azkar/domain/lists';
import { useSettings } from '@/state/settings-store';
import { space } from '@/theme/theme';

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
    <Screen edges={HEADER_EDGES} bare>
      <Stack.Screen options={{ title: nodeTitle(node, language) }} />
      <FlatList
        data={node.children}
        keyExtractor={(child) => child.id}
        renderItem={({ item: child }) => (
          <ListRow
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
        )}
        // One section has over a hundred subsections; this many fill the screen.
        initialNumToRender={12}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            {node.itemIds.length > 0 ? (
              <ListRow
                icon="azkar"
                title={nodeTitle(node, language)}
                detail={t('azkar.itemCount', { count: node.itemIds.length })}
                onPress={() =>
                  router.push({
                    pathname: '/azkar/[list]',
                    params: { list: libraryListId(node.id) },
                  })
                }
              />
            ) : null}
            {node.children.length > 0 ? (
              <AppText variant="heading" accessibilityRole="header">
                {t('azkar.sections')}
              </AppText>
            ) : null}
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { ...screenContent, gap: space.sm },
  header: { gap: space.lg },
});
