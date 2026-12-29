import { Switch, Text, View } from "react-native";

import { useAppColorScheme, useThemeColors } from "@/lib/theme";

import type { ToggleProps } from "./types";

export function Toggle({ label, detail, value, onChange, disabled, tint }: ToggleProps) {
  const c = useThemeColors();
  // A light knob in both modes; the browser's default is teal when on.
  const knob = useAppColorScheme() === "dark" ? c.foreground : c.primaryForeground;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 17, color: c.foreground }}>{label}</Text>
        {detail ? <Text style={{ fontSize: 15, color: c.mutedForeground }}>{detail}</Text> : null}
      </View>
      {/* The browser's switch draws its knob outside its track in a right-to-left row, so it keeps its own direction. */}
      <View style={{ direction: "ltr" }}>
        <Switch
          accessibilityLabel={label}
          value={value}
          onValueChange={onChange}
          disabled={disabled}
          trackColor={{ true: tint ?? c.primary, false: c.border }}
          thumbColor={knob}
          {...({ activeThumbColor: knob } as object)}
        />
      </View>
    </View>
  );
}
