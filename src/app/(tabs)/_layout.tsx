import { Redirect, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { type ColorValue, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabIcon, type TabIconName } from '@/components/tab-icons';
import { useSettings } from '@/state/settings-store';
import { useTheme } from '@/theme/theme-provider';
import { fonts } from '@/theme/typography';

/** The tab bar's height at the default text size, without the inset below it. */
const TAB_BAR_HEIGHT = 64;
const LABEL_LINE_HEIGHT = 18;
const PILL_WIDTH = 60;
const PILL_HEIGHT = 32;

export default function TabLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const onboarded = useSettings((s) => s.onboarded);
  const languageConfirmed = useSettings((s) => s.languageConfirmed);
  // After a language change reloads the app, onboarding resumes at the location step.
  if (!onboarded)
    return <Redirect href={languageConfirmed ? '/onboarding/location' : '/onboarding'} />;

  // The selected tab is a solid icon set into a pill; the others are outlines.
  // The bar draws both states and fades between them. The tint the bar passes
  // is the label's colour, so the icon inside the pill takes its own.
  const icon = (name: TabIconName) => {
    const Icon = ({ focused, color }: { focused: boolean; color: ColorValue }) => (
      <View style={[styles.pill, focused && { backgroundColor: colors.accent }]}>
        <TabIcon name={name} focused={focused} color={focused ? colors.onAccent : color} />
      </View>
    );
    return Icon;
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        // Labels stay under the icons on wide screens too.
        tabBarLabelPosition: 'below-icon',
        tabBarIconStyle: { width: PILL_WIDTH, height: PILL_HEIGHT },
        tabBarStyle: {
          // Flush with the screen: the same ground, a hairline and no shadow.
          backgroundColor: colors.bg,
          borderTopColor: colors.line,
          elevation: 0,
          shadowOpacity: 0,
          // The bar's own height is fixed, so it grows here with the system text size.
          height:
            TAB_BAR_HEIGHT +
            Math.ceil(LABEL_LINE_HEIGHT * Math.max(0, fontScale - 1)) +
            insets.bottom,
        },
        tabBarLabelStyle: { fontFamily: fonts.ui, fontSize: 12, lineHeight: LABEL_LINE_HEIGHT },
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

const styles = StyleSheet.create({
  pill: {
    width: PILL_WIDTH,
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
