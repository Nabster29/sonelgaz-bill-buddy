import { SymbolView } from "expo-symbols";
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from "react-native";

import { useI18n } from "@/lib/app/i18n";
import { unlock, usePin } from "@/lib/app/pin";
import { useAppState } from "@/lib/app/store";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

import { Ground, T } from "./ui";

/** Holds the app behind the PIN, when one is set, until the right code is typed. */
export function PinGate({ children }: { children: ReactNode }) {
  const c = useThemeColors();
  const { t } = useI18n();
  const { loaded, locked } = usePin();
  const hydrated = useAppState((s) => s.hydrated);
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);

  // The ground alone while saved data is read, so nothing private flashes before the lock.
  if (!loaded || !hydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <Ground />
      </View>
    );
  }
  if (!locked) return <>{children}</>;

  const type = (text: string) => {
    const digits = text.replace(/\D/g, "").slice(0, 4);
    setCode(digits);
    setWrong(false);
    if (digits.length === 4 && !unlock(digits)) {
      setWrong(true);
      setCode("");
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Ground />
      <View className="flex-1 items-center justify-center gap-inset px-margin">
        <SymbolView {...symbolProps("bolt.fill")} size={44} tintColor={c.elec} />
        <T center className="text-[22px] font-bold">
          {t("appName")}
        </T>
        <T center className={wrong ? "text-destructive" : "text-muted-foreground"}>
          {wrong ? t("pinWrong") : t("pinEnter")}
        </T>
        <TextInput
          accessibilityLabel={t("pinEnter")}
          autoFocus
          value={code}
          onChangeText={type}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={4}
          selectionColor={c.primary}
          className="min-h-[56px] w-[180px] rounded-control bg-input text-center text-[28px] text-foreground"
          style={{ borderWidth: StyleSheet.hairlineWidth, borderColor: c.glassBorder, letterSpacing: 12 }}
        />
      </View>
    </KeyboardAvoidingView>
  );
}
