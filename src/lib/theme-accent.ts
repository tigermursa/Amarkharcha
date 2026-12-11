// src/lib/theme-accent.ts
//
// Centralized accent-color system. A single user-selected hex color is
// converted to HSL and expanded into the app's design tokens (both the
// Tailwind v4 `--color-*` hex vars and the HSL-channel vars used by charts
// like `hsl(var(--primary))`), separately tuned for light/dark mode.
// Components never reference a concrete palette — they use tokens such as
// `bg-primary`, `bg-card`, `border-border`, so changing the accent re-themes
// the whole app with no per-page code.

export const ACCENT_STORAGE_KEY = "amar-accent-color";
export const DEFAULT_ACCENT = "#2d6a4f";

export interface AccentPreset {
  name: string;
  value: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { name: "Emerald", value: "#2d6a4f" },
  { name: "Ocean", value: "#2563eb" },
  { name: "Violet", value: "#7c3aed" },
  { name: "Indigo", value: "#4f46e5" },
  { name: "Rose", value: "#e11d48" },
  { name: "Amber", value: "#d97706" },
  { name: "Teal", value: "#0f766e" },
  { name: "Pink", value: "#db2777" },
];

interface Hsl {
  h: number;
  s: number;
  l: number;
}

export function hexToHsl(hex: string): Hsl {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return hexToHsl(DEFAULT_ACCENT);
  const num = parseInt(match[1], 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100 };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function normalizeHex(hex: string): string {
  return /^#?[0-9a-f]{6}$/i.test(hex.trim())
    ? `#${hex.trim().replace(/^#/, "").toLowerCase()}`
    : DEFAULT_ACCENT;
}

const hslStr = ({ h, s, l }: Hsl) => `hsl(${h}, ${s}%, ${l}%)`;
const hslChannels = ({ h, s, l }: Hsl) => `${h} ${s}% ${l}%`;
const clampSat = (s: number) => Math.min(85, Math.max(12, s));

// Relative luminance of an HSL color, to pick readable foreground text.
function luminance({ h, s, l }: Hsl): number {
  const sat = s / 100;
  const lig = l / 100;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return lig - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  const [r, g, b] = [f(0), f(8), f(4)];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export type AccentTokens = Record<string, string>;

/** Expand one accent color into all design tokens for the given mode. */
export function buildAccentTokens(hex: string, isDark: boolean): AccentTokens {
  const { h, s } = hexToHsl(hex);
  const sat = clampSat(s);
  const accentHue = (h + 45) % 360;

  const primary: Hsl = { h, s: sat, l: isDark ? 62 : 40 };
  const accent: Hsl = { h: accentHue, s: sat, l: isDark ? 68 : 46 };
  const onPrimary: Hsl =
    luminance(primary) > 0.35 ? { h, s: sat, l: 14 } : { h: 0, s: 0, l: 100 };

  const background: Hsl = { h, s: isDark ? 22 : 32, l: isDark ? 8 : 97 };
  const foreground: Hsl = { h, s: isDark ? 28 : 30, l: isDark ? 90 : 10 };
  const card: Hsl = { h, s: isDark ? 18 : 24, l: isDark ? 12 : 99 };
  const border: Hsl = { h, s: isDark ? 20 : 24, l: isDark ? 22 : 87 };
  const mutedText: Hsl = { h, s: 14, l: isDark ? 66 : 42 };
  const mutedSurface: Hsl = { h, s: isDark ? 18 : 20, l: isDark ? 16 : 95 };

  const gradientVia: Hsl = {
    h: Math.round((h + 22.5) % 360), // midway from primary to accent hue
    s: sat,
    l: isDark ? 55 : 48,
  };

  const tokens: Record<string, [string, Hsl]> = {
    "--color-primary": ["--primary", primary],
    "--color-primary-foreground": ["--primary-foreground", onPrimary],
    "--color-accent": ["--accent", accent],
    "--color-accent-foreground": ["--accent-foreground", onPrimary],
    "--color-background": ["--background", background],
    "--color-foreground": ["--foreground", foreground],
    "--color-card": ["--card", card],
    "--color-card-foreground": ["--card-foreground", foreground],
    "--color-border": ["--border", border],
    "--color-muted": ["--muted-foreground", mutedText],
    "--color-ring": ["--ring", primary],
  };

  const result: AccentTokens = {};
  for (const [hexVar, [channelVar, value]] of Object.entries(tokens)) {
    result[hexVar] = hslStr(value);
    result[channelVar] = hslChannels(value);
  }
  result["--muted"] = hslChannels(mutedSurface);

  result["--gradient-from"] = hslStr(primary);
  result["--gradient-via"] = hslStr(gradientVia);
  result["--gradient-to"] = hslStr(accent);
  result["--glow"] = `hsl(${primary.h}, ${primary.s}%, ${primary.l}%, 0.35)`;

  return result;
}

export function presetNameFor(hex: string): string | null {
  const normalized = normalizeHex(hex);
  return (
    ACCENT_PRESETS.find((p) => normalizeHex(p.value) === normalized)?.name ??
    null
  );
}
