import { colorScheme } from "nativewind";
import { useEffect, useLayoutEffect, useRef } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { useAppState, type AppearanceChoice } from "@/lib/app/store";
import { useThemeColors } from "@/lib/theme";

// The change of mode is softened by a veil: it rises in the current ground color, shifts to the new one, then lifts.
const RISE_MS = 160;
const SHIFT_MS = 220;
const LIFT_MS = 260;

const apply = (choice: AppearanceChoice) => colorScheme.set(choice === "auto" ? "system" : choice);

/**
 * Applies the person's Clair / Sombre / Automatique choice (saved on the phone, "auto" by default) and softens each change.
 * Mount it once the saved state is read, above the screens.
 */
export function ThemeVeil() {
  const choice = useAppState((s) => s.appearance ?? "auto");
  const c = useThemeColors();
  const applied = useRef<AppearanceChoice | null>(null);
  const opacity = useSharedValue(0);
  const tone = useSharedValue(c.background);

  useLayoutEffect(() => {
    if (applied.current === null) {
      // First render: no veil, the app opens directly in the chosen mode.
      applied.current = choice;
      apply(choice);
      return;
    }
    if (applied.current === choice) return;
    applied.current = choice;
    opacity.value = withTiming(1, { duration: RISE_MS, easing: Easing.out(Easing.quad) });
    const timer = setTimeout(() => {
      apply(choice);
      opacity.value = withDelay(SHIFT_MS, withTiming(0, { duration: LIFT_MS, easing: Easing.out(Easing.quad) }));
    }, RISE_MS + 10);
    return () => clearTimeout(timer);
  }, [choice, opacity]);

  useEffect(() => {
    tone.value = withTiming(c.background, { duration: SHIFT_MS });
  }, [c.background, tone]);

  const veil = useAnimatedStyle(() => ({ opacity: opacity.value, backgroundColor: tone.value }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, veil]} />;
}
