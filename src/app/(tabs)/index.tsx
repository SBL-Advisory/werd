import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icons';
import { PlaceholderCard } from '@/components/placeholder-card';
import { Rosette } from '@/components/rosette';
import { Screen, TAB_EDGES } from '@/components/screen';
import { useSettings } from '@/state/settings-store';
import { radius, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

export default function HomeScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);
  const today = new Date().toLocaleDateString(language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <Screen edges={TAB_EDGES}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <Rosette size={30} />
          <AppText variant="display" color="ink" style={styles.wordmark}>
            {t('app.name')}
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.settings')}
          onPress={() => router.push('/settings')}
          style={[styles.iconButton, { backgroundColor: colors.surface2 }]}
        >
          <Icon name="settings" color={colors.ink} size={22} />
        </Pressable>
      </View>
      <View>
        <AppText variant="title">{t('home.greeting')}</AppText>
        <AppText color="muted">{today}</AppText>
      </View>
      <PlaceholderCard text={t('home.comingSoon')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wordmark: { fontSize: 26, lineHeight: 40 },
  iconButton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
