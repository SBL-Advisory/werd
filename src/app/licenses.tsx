import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { HEADER_EDGES } from '@/components/screen';
import { allLicenseRows, type LicenseRow } from '@/features/about/licenses';
import { contentColumn, space } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

/**
 * The licence texts of the libraries in the app. They are long, so they are a
 * list of paragraphs, and only those near the screen are drawn.
 */
export default function LicensesScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <SafeAreaView edges={HEADER_EDGES} style={[styles.fill, { backgroundColor: colors.bg }]}>
      <FlatList
        data={allLicenseRows()}
        keyExtractor={(row) => row.key}
        contentContainerStyle={styles.list}
        ListHeaderComponent={<AppText color="muted">{t('about.licenses.body')}</AppText>}
        renderItem={renderRow}
      />
    </SafeAreaView>
  );
}

function renderRow({ item }: { item: LicenseRow }) {
  return item.kind === 'heading' ? (
    <View style={[styles.english, styles.heading]}>
      <AppText variant="heading" accessibilityRole="header">
        {item.title}
      </AppText>
      <AppText variant="small" color="muted">
        {item.license}
      </AppText>
      {item.names ? <AppText variant="small">{item.names}</AppText> : null}
    </View>
  ) : (
    <View style={styles.english}>
      <AppText variant="small" selectable>
        {item.text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { ...contentColumn, paddingHorizontal: space.xl, paddingVertical: space.lg, gap: space.sm },
  // The texts are English in both languages, so they start on the left in Arabic too.
  english: { direction: 'ltr' },
  heading: { marginTop: space.lg },
});
