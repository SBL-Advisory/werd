import { router } from 'expo-router';

import { Screen, HEADER_EDGES } from '@/components/screen';
import { ContentBanner } from '@/features/azkar/components/content-banner';
import { ListRow } from '@/features/azkar/components/list-row';
import { azkarBundle } from '@/features/azkar/content';
import { nodeTitle } from '@/features/azkar/domain/lists';
import { useSettings } from '@/state/settings-store';

/** The top chapters of the library. */
export default function LibraryScreen() {
  const chapters = azkarBundle().library;
  const language = useSettings((s) => s.language);
  return (
    <Screen edges={HEADER_EDGES}>
      <ContentBanner />
      {chapters.map((node) => (
        <ListRow
          key={node.id}
          title={nodeTitle(node, language)}
          onPress={() => router.push({ pathname: '/library/[node]', params: { node: node.id } })}
        />
      ))}
    </Screen>
  );
}
