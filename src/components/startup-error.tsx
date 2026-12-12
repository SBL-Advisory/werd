import { reloadAppAsync } from 'expo';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';
import { dark, light } from '@/theme/colors';
import { radius, space, touchTarget } from '@/theme/theme';
import { type } from '@/theme/typography';

/**
 * Shown when the app cannot open its database or read its settings. It runs
 * outside the theme and language providers, so it reads the palettes and both
 * languages' strings directly: the saved language is unknown at this point.
 */
export function StartupError({ error }: { error: Error }) {
  const scheme = useColorScheme();
  const colors = scheme === 'dark' ? dark : light;

  useEffect(() => {
    console.error('Start-up failed', error);
    void SplashScreen.hideAsync();
  }, [error]);

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.bg }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={styles.body}>
        {[ar, en].map((strings, index) => (
          <View key={index} style={styles.block}>
            <Text
              style={[type.title, styles.center, { color: colors.ink }]}
              accessibilityRole="header"
            >
              {strings.startup.title}
            </Text>
            <Text style={[type.body, styles.center, { color: colors.muted }]}>
              {strings.startup.body}
            </Text>
          </View>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${ar.startup.retry} / ${en.startup.retry}`}
          onPress={() => void reloadAppAsync('Retry after a start-up failure')}
          style={[styles.button, { backgroundColor: colors.accent }]}
        >
          <Text style={[type.heading, { color: colors.onAccent }]}>
            {ar.startup.retry} / {en.startup.retry}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: { flex: 1, justifyContent: 'center', padding: space.xl, gap: space.xl },
  // Centred: the two languages run in opposite directions on one screen.
  block: { gap: space.sm },
  center: { textAlign: 'center' },
  button: {
    minHeight: touchTarget + 4,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
  },
});
