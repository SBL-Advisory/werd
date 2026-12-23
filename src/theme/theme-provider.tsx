import { createContext, useContext, useMemo, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';

import { useSettings } from '@/state/settings-store';

import { DEFAULT_APP_COLOR } from './app-color';
import { makeTheme, resolveScheme, type Theme } from './theme';

const ThemeContext = createContext<Theme>(makeTheme('light', DEFAULT_APP_COLOR));

export function ThemeProvider({ children }: PropsWithChildren) {
  const preference = useSettings((s) => s.theme);
  const color = useSettings((s) => s.color);
  const system = useColorScheme();
  const theme = useMemo(
    () => makeTheme(resolveScheme(preference, system), color),
    [preference, system, color],
  );
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
