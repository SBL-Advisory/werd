import { useRouter } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { cityName, countryName, searchCities, type City } from '@/features/location/cities';
import { deviceTimeZone } from '@/features/location/device-location';
import { locationOfCity } from '@/features/location/place';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useSettings } from '@/state/settings-store';
import { contentColumn, radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';
import { fonts } from '@/theme/typography';

/** Choose a city from the bundled list. Works offline; nothing typed leaves the phone. */
export default function LocationSearch() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);
  const setLocation = useSettings((s) => s.setLocation);
  const { busy, failed, run } = useAsyncAction();
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const results = useMemo(() => searchCities(deferred), [deferred]);

  const choose = (city: City) =>
    run(async () => {
      await setLocation(locationOfCity(city, deviceTimeZone()));
      router.back();
    });

  return (
    <SafeAreaView
      edges={['left', 'right', 'bottom']}
      style={[styles.fill, { backgroundColor: colors.bg }]}
    >
      <View style={styles.top}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          autoFocus
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="search"
          placeholder={t('location.searchPlaceholder')}
          placeholderTextColor={colors.muted}
          accessibilityLabel={t('location.searchPlaceholder')}
          style={[
            styles.input,
            { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        />
        {failed ? <AppText color="danger">{t('common.saveFailed')}</AppText> : null}
      </View>
      <FlatList
        data={results}
        keyExtractor={(city) => String(city.id)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <AppText color="muted">
            {deferred.trim() === '' ? t('location.searchHint') : t('location.noResults')}
          </AppText>
        }
        ListFooterComponent={
          <AppText variant="label" color="muted" style={styles.credit}>
            {t('location.credit')}
          </AppText>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void choose(item)}
            style={({ pressed }) => [
              styles.row,
              {
                backgroundColor: colors.surface,
                borderColor: colors.line,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <AppText variant="heading">{cityName(item, language)}</AppText>
            <AppText variant="small" color="muted">
              {countryName(item.countryCode, language)}
            </AppText>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { ...contentColumn, paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.sm },
  input: {
    minHeight: touchTarget + 4,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    fontFamily: fonts.ui,
    fontSize: 16,
  },
  list: { ...contentColumn, padding: space.xl, gap: space.sm },
  row: {
    minHeight: touchTarget + 12,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  credit: { marginTop: space.lg },
});
