import { NavigationBar } from 'expo-navigation-bar';
import { useEffect, useLayoutEffect } from 'react';
import { Appearance, Platform } from 'react-native';

import type { ColorScheme, ThemePreference } from './theme';

/** Whether this run of the app has told the phone to use another mode than its own. */
let overridden = false;

/**
 * Has what the phone draws for Werd follow the theme chosen in the app: its
 * dialogs, the keyboard on an iPhone, and Android's navigation bar.
 */
export function useSystemAppearance(preference: ThemePreference, scheme: ColorScheme): void {
  // Before the splash is hidden, which waits for an ordinary effect.
  useLayoutEffect(() => {
    // Nobody who follows the phone needs this, until they come back from a choice of their own.
    if (preference === 'system' && !overridden) return;
    overridden = preference !== 'system';
    Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
  }, [preference]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    // The style names the buttons. Behind them Android draws a veil that is light under dark
    // buttons and dark under light ones. The library skips a style that it set before, also when
    // Android has opened a new window since, so the other style goes first.
    NavigationBar.setStyle(scheme);
    NavigationBar.setStyle(scheme === 'dark' ? 'light' : 'dark');
  }, [scheme]);
}
