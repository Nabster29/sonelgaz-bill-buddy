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
  background: "#e8eef6",
  foreground: "#1e293b",
  card: "#e8eef6",
  cardForeground: "#1e293b",
  primary: "#0f766e",
  primaryForeground: "#ffffff",
  secondary: "#dde5f0",
  secondaryForeground: "#1e293b",
  muted: "#d6dfeb",
  mutedForeground: "#56657b",
  destructive: "#c81e1e",
  destructiveForeground: "#ffffff",
  border: "#d0d9e6",
  input: "#e8eef6",
  // Text-grade blue (electricity), teal (gas) and amber (warnings); the brighter brand values fill shapes.
  elec: "#1d4ed8",
  gas: "#0f766e",
  warn: "#b45309",
  elecBright: "#3b82f6",
  gasBright: "#14b8a6",
  warnFill: "rgba(245,158,11,0.16)",
  track: "#d6dfeb",
  line: "rgba(30,41,59,0.10)",
  edge: "rgba(255,255,255,0.7)",
  onGradient: "#ffffff",
  gradBrand: ["#3b82f6", "#14b8a6", "#22c55e"],
  gradElec: ["#60a5fa", "#3b82f6"],
  gradGas: ["#14b8a6", "#22c55e"],
  // Slightly deeper than the brand values, so a white label stays readable on it.
  gradButton: ["#2563eb", "#0d9488"],
  shadowRaised: "-6px -6px 14px rgba(255,255,255,0.9), 6px 6px 14px rgba(163,177,198,0.6)",
  shadowSmall: "-3px -3px 8px rgba(255,255,255,0.9), 3px 3px 8px rgba(163,177,198,0.6)",
  shadowInset: "inset 3px 3px 6px rgba(163,177,198,0.6), inset -3px -3px 6px rgba(255,255,255,0.9)",
  shadowGlow: "0px 8px 18px rgba(37,99,235,0.30)",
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
