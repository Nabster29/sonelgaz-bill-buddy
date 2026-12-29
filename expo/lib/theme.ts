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
const soft = {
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
} as const;

// The app is light only, so both schemes share one set of values.
export const palette = { light: soft, dark: soft } as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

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
