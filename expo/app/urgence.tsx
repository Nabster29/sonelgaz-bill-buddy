import { LinearGradient } from "expo-linear-gradient";
import * as Linking from "expo-linking";
import { SymbolView } from "expo-symbols";
import { Text, View } from "react-native";

import { Card, Press, Screen, T } from "@/components/app/ui";
import { useToast } from "@/components/ui/Toast";
import { useI18n, type StringKey } from "@/lib/app/i18n";
import { symbolProps } from "@/lib/symbols";
import { radius, useThemeColors } from "@/lib/theme";

const NUMBERS: { number: string; name: StringKey; detail: StringKey }[] = [
  { number: "3303", name: "callSonelgaz", detail: "callSonelgazDetail" },
  { number: "14", name: "callCivil", detail: "callCivilDetail" },
  { number: "17", name: "callPolice", detail: "callPoliceDetail" },
];

const STEPS: StringKey[] = ["step1", "step2", "step3", "step4", "step5"];

export default function EmergencyScreen() {
  const c = useThemeColors();
  const { t } = useI18n();
  const toast = useToast();
  const call = (number: string) => {
    Linking.openURL(`tel:${number}`).catch(() => toast.show({ message: t("callFailed") }));
  };

  return (
    <Screen tab={false}>
      <View className="gap-item">
        {NUMBERS.map((entry, i) => (
          <Press
            key={entry.number}
            label={`${t(entry.name)} ${entry.number}`}
            onPress={() => call(entry.number)}
            className="min-h-[76px] flex-row items-center gap-item px-4"
            fill={{ borderRadius: radius.card, backgroundColor: i === 0 ? c.destructive : c.card, boxShadow: c.shadowRaised }}
          >
            <SymbolView {...symbolProps("phone.fill")} size={22} tintColor={i === 0 ? c.destructiveForeground : c.destructive} />
            <View className="flex-1">
              <T className={i === 0 ? "text-[17px] font-bold text-destructive-foreground" : "text-[17px] font-bold"}>{t(entry.name)}</T>
              <T className={i === 0 ? "text-[13px] text-destructive-foreground" : "text-[13px] text-muted-foreground"}>{t(entry.detail)}</T>
            </View>
            <Text
              className={i === 0 ? "text-[28px] font-bold text-destructive-foreground" : "text-[28px] font-bold text-foreground"}
              style={{ fontVariant: ["tabular-nums"], lineHeight: 34 }}
            >
              {entry.number}
            </Text>
          </Press>
        ))}
      </View>

      <Card>
        <View className="gap-item">
          <T className="text-[17px] font-extrabold">{t("gasSmell")}</T>
          {STEPS.map((step, i) => (
            <View key={step} className="flex-row items-center gap-item">
              <LinearGradient colors={c.gradGas} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center" }}>
                <Text className="text-[13px] font-extrabold text-primary-foreground">{i + 1}</Text>
              </LinearGradient>
              <T className="flex-1">{t(step)}</T>
            </View>
          ))}
        </View>
      </Card>
    </Screen>
  );
}
