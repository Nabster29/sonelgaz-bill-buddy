import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
const dark = {
    background: "#06171a",
    foreground: "#eaf7f4",
    card: "#0e2a2c",
    cardForeground: "#eaf7f4",
    primary: "#2dd4a8",
    primaryForeground: "#04201c",
    secondary: "#12343a",
    secondaryForeground: "#eaf7f4",
    muted: "#12343a",
    mutedForeground: "#9dbfb9",
    destructive: "#ff6b5e",
    destructiveForeground: "#1a0503",
    border: "#1f4447",
    input: "#0f2f33",
    elec: "#ffd23f",
    gas: "#5ab8ff",
    glass: "rgba(255,255,255,0.07)",
    glassStrong: "rgba(255,255,255,0.11)",
    glassBorder: "rgba(255,255,255,0.16)",
    groundTop: "#0a2b2c",
    groundBottom: "#041114",
  } as const;

// The app is dark only, so both schemes share one set of values.
export const palette = { light: dark, dark } as const;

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
