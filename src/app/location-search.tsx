import { useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useDeferredValue, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { ErrorText } from '@/components/error-text';
import { cityName, searchCities, type City } from '@/features/location/cities';
import { deviceTimeZone } from '@/features/location/device-location';
import { cityDetails, locationOfCity } from '@/features/location/place';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useSettings } from '@/state/settings-store';
import { contentColumn, radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';
import { fonts } from '@/theme/typography';

/** Choose a city from the bundled list. Works offline; nothing typed leaves the phone. */
export default function LocationSearch() {
  const { t } = useTranslation();
  const router = useRouter();
  const headerHeight = useHeaderHeight();
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);
  const setLocation = useSettings((s) => s.setLocation);
  const { busy, failed, run } = useAsyncAction();
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const results = useMemo(() => searchCities(deferred), [deferred]);
  const details = useMemo(() => cityDetails(results, language), [results, language]);
  const searched = deferred.trim() !== '';

  const choose = (city: City) =>
    run(async () => {
      await setLocation(locationOfCity(city, deviceTimeZone()));
      router.back();
    });

  // The window does not shrink for the keyboard, which would cover the results.
  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      style={styles.fill}
    >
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
          {failed ? <ErrorText>{t('common.saveFailed')}</ErrorText> : null}
        </View>
        <FlatList
          data={results}
          keyExtractor={(city) => String(city.id)}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <AppText color="muted">
              {searched ? t('location.noResults') : t('location.searchHint')}
            </AppText>
          }
          ListFooterComponent={
            <View style={styles.footer}>
              {searched ? (
                <AppText variant="small" color="muted">
                  {t('location.smallPlaces')}
                </AppText>
              ) : null}
              <AppText variant="label" color="muted">
                {t('location.credit')}
              </AppText>
            </View>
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
                {details.get(item.id)}
              </AppText>
            </Pressable>
          )}
        />
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { ...contentColumn, paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.sm },
  input: {
    minHeight: touchTarget,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    fontFamily: fonts.ui,
    fontSize: 16,
  },
  list: { ...contentColumn, padding: space.xl, gap: space.sm },
  row: {
    minHeight: touchTarget + 8,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  footer: { marginTop: space.lg, gap: space.lg },
});
