import { Redirect, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ColorValue } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { useSettings } from '@/state/settings-store';
import { useTheme } from '@/theme/theme-provider';
import { fonts } from '@/theme/typography';

export default function TabLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const onboarded = useSettings((s) => s.onboarded);
  const languageConfirmed = useSettings((s) => s.languageConfirmed);
  // After a language change reloads the app, onboarding resumes at the location step.
  if (!onboarded)
    return <Redirect href={languageConfirmed ? '/onboarding/location' : '/onboarding'} />;

  const icon = (name: IconName) => {
    const TabIcon = ({ color }: { color: ColorValue }) => <Icon name={name} color={color} />;
    return TabIcon;
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
        tabBarLabelStyle: { fontFamily: fonts.ui, fontSize: 12 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home'), tabBarIcon: icon('home') }} />
      <Tabs.Screen
        name="prayer"
        options={{ title: t('tabs.prayer'), tabBarIcon: icon('prayer') }}
      />
      <Tabs.Screen name="azkar" options={{ title: t('tabs.azkar'), tabBarIcon: icon('azkar') }} />
      <Tabs.Screen name="qibla" options={{ title: t('tabs.qibla'), tabBarIcon: icon('qibla') }} />
    </Tabs>
  );
}
