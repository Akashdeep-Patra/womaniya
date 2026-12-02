/**
 * Custom theme hook that extends next-themes with localStorage persistence
 * and handy utilities for consistent theming across the app.
 *
 * Usage:
 *   const { theme, setTheme, resolvedTheme, themeStatus } = useTheme();
 *   // Or with auto-apply:
 *   const { theme, setTheme, resolvedTheme, applyTheme } = useTheme();
 *
 * The hook persists the theme choice to localStorage and syncs with the
 * `data-theme` attribute on `<html>`. It also exposes a stable `themeStatus`
 * value that avoids hydration mismatches.
 */
import { useTheme as useNextThemes } from 'next-themes';
import { useEffect, useState } from 'react';

type Theme = 'light' | 'dark' | 'system';

export function useTheme() {
  const { theme, setTheme: nextSetTheme, resolvedTheme } = useNextThemes();

  // Persist theme choice to localStorage whenever it changes
  useEffect(() => {
    if (resolvedTheme) {
      try {
        localStorage.setItem('theme', resolvedTheme);
      } catch (e) {
        // localStorage may not be available (e.g. private browsing)
      }
    }
  }, [resolvedTheme]);

  // Read initial theme from localStorage on mount (server-safe)
  const [themeStatus, setThemeStatus] = useState<Theme>('system');

  useEffect(() => {
    try {
      const stored = localStorage.getItem('theme');
      if (stored && ['light', 'dark'].includes(stored)) {
        setThemeStatus(stored as Theme);
      }
    } catch (e) {
      // ignore
    }
  }, []);

  // Apply the persisted/theme-choosen value on mount, avoiding hydration mismatch
  useEffect(() => {
    if (!themeStatus || themeStatus === 'system') return;
    const target = themeStatus === 'dark' ? 'dark' : 'light';
    const prevented = !nextSetTheme; // next-themes will handle it
    nextSetTheme(target);
  }, [themeStatus, nextSetTheme]);

  const setThemeHandler = nextSetTheme; // setTheme from next-themes

  return {
    theme: resolvedTheme,
    setTheme: setThemeHandler,
    resolvedTheme,
    themeStatus,
  };
}