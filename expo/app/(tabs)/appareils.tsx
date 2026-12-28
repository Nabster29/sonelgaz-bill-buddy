import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { Field, Glass, Press, QuietButton, Screen, T, TopBar } from "@/components/app/ui";
import { SegmentedControl } from "@/components/native";
import { useToast } from "@/components/ui/Toast";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { applianceCost, formatAmount, parseNumber } from "@/lib/app/billing";
import { useI18n, type StringKey } from "@/lib/app/i18n";
import { scanPlate } from "@/lib/api.gen";
import { getPhoto } from "@/lib/app/photo";
import { isBackendAvailable } from "@/lib/lovable-api";
import { useSession } from "@/lib/supabase-auth";
import { useEntrance } from "@/lib/motion";
import { useThemeColors } from "@/lib/theme";

const PRESETS: { key: StringKey; watts: number; hours: number }[] = [
  { key: "ac", watts: 1500, hours: 6 },
  { key: "heater", watts: 2000, hours: 2 },
  { key: "fridge", watts: 150, hours: 24 },
  { key: "washer", watts: 500, hours: 1 },
  { key: "tv", watts: 100, hours: 5 },
  { key: "bulb", watts: 10, hours: 6 },
];

type TierChoice = "0" | "1" | "2";

export default function AppliancesScreen() {
  const c = useThemeColors();
  const { t } = useI18n();
  const enter = useEntrance("appliances");
  const [watts, setWatts] = useState("1500");
  const [hours, setHours] = useState("6");
  const [tier, setTier] = useState<TierChoice>("2");
  const toast = useToast();
  const { session } = useSession();
  const [readingPlate, setReadingPlate] = useState(false);
  const plate = async () => {
    if (readingPlate) return;
    if (!session) {
      toast.show({ message: t("signInNeeded"), action: { label: t("signIn"), onPress: () => router.push("/profil") } });
      return;
    }
    if (!isBackendAvailable()) return toast.show({ message: t("backendOff") });
    const picked = await getPhoto("camera");
    if ("problem" in picked) {
      if (picked.problem === "unavailable") toast.show({ message: t("cameraOff") });
      if (picked.problem === "denied") toast.show({ message: t("cameraDenied") });
      if (picked.problem === "unreadable") toast.show({ message: t("photoUnreadable") });
      return;
    }
    setReadingPlate(true);
    try {
      const reading = await scanPlate(picked.photo);
      if (reading.watts === null) toast.show({ message: t("plateNothing") });
      else {
        setWatts(String(Math.round(reading.watts)));
        toast.show({ message: t("plateRead", { n: Math.round(reading.watts) }) });
      }
    } catch {
      toast.show({ message: t("scanFailed") });
    } finally {
      setReadingPlate(false);
    }
  };
  const cost = applianceCost(parseNumber(watts), parseNumber(hours), Number(tier));
  const rows = [
    { label: t("perHour"), value: cost.hour },
    { label: t("perDay"), value: cost.day },
    { label: t("perMonth"), value: cost.month },
  ];

  return (
    <Screen>
      <TopBar title={t("tabAppliances")} />

      <Animated.View entering={enter(0)}>
        <Glass strong>
          <T className="text-[13px] text-muted-foreground">{t("costTitle")}</T>
          <View className="flex-row" style={{ direction: "ltr" }}>
            <RollingNumber value={cost.month.cost} format={(v) => formatAmount(v)} size={44} unit="DA" color={c.elec} />
          </View>
          <View className="mt-item">
            {rows.map((row) => (
              <View key={row.label} className="min-h-[36px] flex-row items-center gap-stack">
                <T className="flex-1 text-muted-foreground">{row.label}</T>
                <Text className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {formatAmount(row.value.kwh, 2)} {t("kwh")}
                </Text>
                <Text className="text-[15px] font-semibold text-foreground" style={{ width: 112, textAlign: "right", fontVariant: ["tabular-nums"] }}>
                  {formatAmount(row.value.cost)} DA
                </Text>
              </View>
            ))}
          </View>
        </Glass>
      </Animated.View>

      <Animated.View entering={enter(1)}>
        <View className="gap-item">
        <View className="flex-row gap-item">
          <Field style={{ flex: 1 }} label={t("power")} unit="W" value={watts} onChangeText={setWatts} />
          <Field style={{ flex: 1 }} label={t("hoursPerDay")} unit="h" value={hours} onChangeText={setHours} />
        </View>
        <View className="flex-row">
          <QuietButton icon="camera" label={readingPlate ? t("readingPlate") : t("scanPlate")} onPress={() => void plate()} />
        </View>
        <View className="gap-stack">
          <T className="text-[13px] text-muted-foreground">{t("priceTier")}</T>
          <SegmentedControl
            options={[
              { label: `${t("tier")} 1`, value: "0" },
              { label: `${t("tier")} 2`, value: "1" },
              { label: `${t("tier")} 3`, value: "2" },
            ]}
            value={tier}
            onChange={setTier}
          />
        </View>
        </View>
      </Animated.View>

      <View className="gap-stack">
        <T className="text-[17px] font-semibold">{t("presets")}</T>
        <View className="flex-row flex-wrap gap-stack">
          {PRESETS.map((preset) => {
            const selected = parseNumber(watts) === preset.watts && parseNumber(hours) === preset.hours;
            return (
              <Press
                key={preset.key}
                label={t(preset.key)}
                onPress={() => {
                  setWatts(String(preset.watts));
                  setHours(String(preset.hours));
                }}
                className="rounded-control px-4"
                fill={{ borderRadius: 12, backgroundColor: selected ? c.primary : c.glassStrong }}
              >
                <Text className={selected ? "text-[15px] font-semibold text-primary-foreground" : "text-[15px] text-foreground"}>
                  {t(preset.key)} · {preset.watts} W
                </Text>
              </Press>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}
