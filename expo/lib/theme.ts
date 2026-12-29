import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
// The look is soft neumorphic: surfaces share the ground's color and are lifted (or pressed in) by a pair of shadows,
// a light one up-left and a darker one down-right.
type Pair = readonly [string, string];
type Palette = Record<
  | "background" | "foreground" | "card" | "cardForeground" | "primary" | "primaryForeground" | "secondary" | "secondaryForeground"
  | "muted" | "mutedForeground" | "destructive" | "destructiveForeground" | "border" | "input" | "elec" | "gas" | "water"
  | "waterBright" | "warn" | "elecBright" | "gasBright" | "track" | "line" | "edge" | "shadowRaised" | "shadowSmall" | "shadowInset"
  | "shadowGlow" | "shadowInsetSolid" | "ripple" | "shadowPressed" | "alarm" | "alarmForeground" | "accentTint",
  string
> &
  Record<"gradElec" | "gradGas" | "gradWater" | "gradWaterSoft" | "gradButton", Pair>;

const soft: Palette = {
  background: "#eaeff6",
  foreground: "#1b2a4e",
  card: "#eaeff6",
  cardForeground: "#1b2a4e",
  primary: "#2563eb",
  primaryForeground: "#ffffff",
  secondary: "#dde5f0",
  secondaryForeground: "#1b2a4e",
  muted: "#d6dfeb",
  mutedForeground: "#5a6885",
  destructive: "#c81e1e",
  destructiveForeground: "#ffffff",
  border: "#d0d9e6",
  input: "#eaeff6",
  // Color is used sparingly. Text-grade blue (electricity) and orange (gas, warnings); the brighter values fill shapes.
  elec: "#2563eb",
  gas: "#b45309",
  // Blue-cyan for water.
  water: "#0e7490",
  waterBright: "#06b6d4",
  warn: "#b45309",
  elecBright: "#3b82f6",
  gasBright: "#f59e0b",
  track: "#dbe3ee",
  line: "rgba(27,42,78,0.08)",
  edge: "rgba(255,255,255,0.6)",
  gradElec: ["#60a5fa", "#3b82f6"],
  gradGas: ["#fbbf24", "#f59e0b"],
  gradWater: ["#22d3ee", "#06b6d4"],
  gradWaterSoft: ["#a5f3fc", "#67e8f9"],
  gradButton: ["#3b82f6", "#2563eb"],
  shadowRaised: "-6px -6px 14px rgba(255,255,255,0.85), 6px 6px 14px rgba(166,180,200,0.45)",
  shadowSmall: "-3px -3px 7px rgba(255,255,255,0.85), 3px 3px 7px rgba(166,180,200,0.45)",
  shadowInset: "inset 3px 3px 6px rgba(166,180,200,0.5), inset -3px -3px 6px rgba(255,255,255,0.85)",
  shadowGlow: "0px 6px 14px rgba(59,130,246,0.28)",
  // On a filled button: the inner shadow under a finger, and the wave that spreads from the touch.
  shadowInsetSolid: "inset 0px 3px 8px rgba(15,23,42,0.30)",
  ripple: "rgba(255,255,255,0.5)",
  shadowPressed: "inset 5px 5px 11px #c6cedb, inset -5px -5px 11px #ffffff",
  alarm: "#c81e1e",
  alarmForeground: "#ffffff",
  accentTint: "#d5e2f7",
};

// Dark neumorphic: a very dark night-blue ground, cards one tone lighter, lifted by a dark shadow (#12151b) and a
// barely visible light edge (white at 4%); never a bright white shadow, which breaks the relief on dark.
// Service colors are a step brighter than in light so they stay readable.
const night: Palette = {
  background: "#1b1f27",
  foreground: "#e8eaed",
  card: "#222730",
  cardForeground: "#e8eaed",
  primary: "#60a5fa",
  primaryForeground: "#0f1b33",
  secondary: "#272c36",
  secondaryForeground: "#e8eaed",
  muted: "#2b313c",
  mutedForeground: "#a7afbc",
  destructive: "#f87171",
  destructiveForeground: "#1b1f27",
  border: "#333a47",
  input: "#222730",
  elec: "#60a5fa",
  gas: "#fbbf24",
  water: "#22d3ee",
  waterBright: "#22d3ee",
  warn: "#fbbf24",
  elecBright: "#60a5fa",
  gasBright: "#fbbf24",
  track: "#2d333e",
  line: "rgba(232,234,237,0.09)",
  edge: "rgba(255,255,255,0.04)",
  gradElec: ["#93c5fd", "#60a5fa"],
  gradGas: ["#fcd34d", "#fbbf24"],
  gradWater: ["#67e8f9", "#22d3ee"],
  gradWaterSoft: ["#0891b2", "#0e7490"],
  gradButton: ["#7db8fb", "#60a5fa"],
  shadowRaised: "-6px -6px 14px rgba(255,255,255,0.04), 6px 6px 14px #12151b",
  shadowSmall: "-3px -3px 7px rgba(255,255,255,0.04), 3px 3px 7px #12151b",
  shadowInset: "inset 3px 3px 6px #12151b, inset -3px -3px 6px rgba(255,255,255,0.04)",
  shadowGlow: "0px 6px 14px rgba(96,165,250,0.20)",
  shadowInsetSolid: "inset 0px 3px 8px rgba(15,23,42,0.35)",
  ripple: "rgba(255,255,255,0.4)",
  shadowPressed: "inset 5px 5px 11px #12151b, inset -5px -5px 11px rgba(255,255,255,0.04)",
  // The emergency call button keeps a strong red with white text in both modes.
  alarm: "#dc2626",
  alarmForeground: "#ffffff",
  accentTint: "#2b3a55",
};

export const palette = { light: soft, dark: night } as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = Palette;

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
