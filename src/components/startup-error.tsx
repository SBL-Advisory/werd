import { reloadAppAsync } from 'expo';
import * as Application from 'expo-application';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WholeText } from '@/components/app-text';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';
import { dark, light } from '@/theme/colors';
import { radius, space, touchTarget } from '@/theme/theme';
import { type } from '@/theme/typography';

/**
 * Shown when the app cannot open its database or read its settings, and when a
 * screen throws later, so its text fits both. It runs outside the theme and
 * language providers, so it reads the palettes and both languages' strings
 * directly: the saved language may be unknown at this point.
 */
export function StartupError({ error }: { error: Error }) {
  const scheme = useColorScheme();
  const colors = scheme === 'dark' ? dark : light;

  useEffect(() => {
    console.error('Werd stopped on an error', error);
    SplashScreen.hide();
  }, [error]);

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.bg }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <ScrollView contentContainerStyle={styles.body}>
        {[ar, en].map((strings, index) => (
          <View key={index} style={styles.block}>
            <WholeText
              style={[type.title, styles.center, { color: colors.ink }]}
              accessibilityRole="header"
            >
              {strings.startup.title}
            </WholeText>
            <WholeText style={[type.body, styles.center, { color: colors.muted }]}>
              {strings.startup.body}
            </WholeText>
            <WholeText style={[type.small, styles.center, { color: colors.muted }]}>
              {Platform.OS === 'ios' ? strings.startup.lastingIos : strings.startup.lasting}
            </WholeText>
          </View>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${ar.startup.retry} / ${en.startup.retry}`}
          onPress={() => void reloadAppAsync('Retry after a start-up failure')}
          style={[styles.button, { backgroundColor: colors.accent }]}
        >
          <WholeText style={[type.heading, { color: colors.onAccent }]}>
            {ar.startup.retry} / {en.startup.retry}
          </WholeText>
        </Pressable>
        <WholeText selectable style={[type.label, styles.center, { color: colors.muted }]}>
          {`${error.message}\nWerd ${Application.nativeApplicationVersion ?? '-'} (${Application.nativeBuildVersion ?? '-'})`}
        </WholeText>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: { flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.xl },
  // Centred: the two languages run in opposite directions on one screen.
  block: { gap: space.sm },
  center: { textAlign: 'center' },
  button: {
    minHeight: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
  },
});
