import { Redirect } from 'expo-router';
import { TopTabs } from 'expo-router/js-top-tabs';
import { useTranslation } from 'react-i18next';

import { BeadTabBar } from '@/components/bead-tab-bar';
import { SwipeTapGuard } from '@/components/swipe-tap-guard';
import { useSettings } from '@/state/settings-store';
import { useTheme } from '@/theme/theme-provider';

/**
 * The five tabs. They are pages that can be swiped between, left and right,
 * with the bar of beads below them; a tap on a bead goes straight to its tab.
 * Arabic lays the pages out from the right, so the swipe follows the reading
 * direction in both languages.
 */
export default function TabLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const onboarded = useSettings((s) => s.onboarded);
  const languageConfirmed = useSettings((s) => s.languageConfirmed);
  // After a language change reloads the app, onboarding resumes at the location step.
  if (!onboarded)
    return <Redirect href={languageConfirmed ? '/onboarding/location' : '/onboarding'} />;

  return (
    <TopTabs
      tabBarPosition="bottom"
      tabBar={(props) => <BeadTabBar {...props} />}
      screenOptions={{ sceneStyle: { backgroundColor: colors.bg } }}
      screenLayout={({ children }) => <SwipeTapGuard>{children}</SwipeTapGuard>}
    >
      <TopTabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <TopTabs.Screen name="prayer" options={{ title: t('tabs.prayer') }} />
      <TopTabs.Screen name="azkar" options={{ title: t('tabs.azkar') }} />
      <TopTabs.Screen name="qibla" options={{ title: t('tabs.qibla') }} />
      <TopTabs.Screen name="settings" options={{ title: t('tabs.settings') }} />
    </TopTabs>
  );
}
