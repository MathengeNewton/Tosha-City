import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance } from 'react-native';
import { getItem, setItem } from '../lib/storage';
import { darkColors, lightColors, radius, spacing, typography, THEME_PREFERENCES } from './tokens';

const THEME_KEY = 'toshacity-owner.theme';

const ThemeContext = createContext(null);

function resolveScheme(preference, systemScheme) {
  if (preference === 'light' || preference === 'dark') return preference;
  return systemScheme === 'dark' ? 'dark' : 'light';
}

export function ThemeProvider({ children }) {
  const [preference, setPreferenceState] = useState('system');
  const [systemScheme, setSystemScheme] = useState(Appearance.getColorScheme() ?? 'light');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    getItem(THEME_KEY)
      .then((saved) => {
        if (THEME_PREFERENCES.includes(saved)) setPreferenceState(saved);
      })
      .finally(() => setReady(true));

    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(colorScheme ?? 'light');
    });
    return () => sub.remove();
  }, []);

  const setPreference = useCallback(async (next) => {
    if (!THEME_PREFERENCES.includes(next)) return;
    setPreferenceState(next);
    await setItem(THEME_KEY, next);
  }, []);

  const scheme = resolveScheme(preference, systemScheme);
  const colors = scheme === 'dark' ? darkColors : lightColors;

  const value = useMemo(
    () => ({
      ready,
      preference,
      scheme,
      isDark: scheme === 'dark',
      colors,
      spacing,
      radius,
      typography,
      setPreference,
    }),
    [ready, preference, scheme, colors, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
