// src/app/providers/AccentThemeProvider.tsx
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useTheme } from "next-themes";
import {
  ACCENT_STORAGE_KEY,
  DEFAULT_ACCENT,
  buildAccentTokens,
  normalizeHex,
} from "@/lib/theme-accent";

interface AccentThemeContextValue {
  accent: string;
  setAccent: (hex: string) => void;
}

const AccentThemeContext = createContext<AccentThemeContextValue>({
  accent: DEFAULT_ACCENT,
  setAccent: () => {},
});

export const useAccentTheme = () => useContext(AccentThemeContext);

/**
 * Applies the user-selected accent color to the global CSS design tokens
 * (see src/lib/theme-accent.ts). Must be nested inside next-themes'
 * ThemeProvider so it can react to light/dark mode. Persists to
 * localStorage only — no backend fields.
 */
export default function AccentThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { resolvedTheme } = useTheme();
  const [accent, setAccentState] = useState(DEFAULT_ACCENT);

  // Load persisted accent after mount (avoids hydration mismatch).
  useEffect(() => {
    const stored = localStorage.getItem(ACCENT_STORAGE_KEY);
    if (stored) setAccentState(normalizeHex(stored));
  }, []);

  useEffect(() => {
    const isDark = resolvedTheme === "dark";
    const tokens = buildAccentTokens(accent, isDark);
    const root = document.documentElement;
    for (const [name, value] of Object.entries(tokens)) {
      root.style.setProperty(name, value);
    }
  }, [accent, resolvedTheme]);

  const setAccent = useCallback((hex: string) => {
    const normalized = normalizeHex(hex);
    setAccentState(normalized);
    localStorage.setItem(ACCENT_STORAGE_KEY, normalized);
  }, []);

  const value = useMemo(() => ({ accent, setAccent }), [accent, setAccent]);

  return (
    <AccentThemeContext.Provider value={value}>
      {children}
    </AccentThemeContext.Provider>
  );
}
