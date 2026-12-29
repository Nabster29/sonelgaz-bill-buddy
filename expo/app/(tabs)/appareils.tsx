import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { Card, Field, Press, QuietButton, Screen, Segmented, T, TopBar } from "@/components/app/ui";
import { Toggle } from "@/components/native";
import { useToast } from "@/components/ui/Toast";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { applianceCost, applianceTier, ELEC_TIERS, formatAmount, ltr, parseNumber } from "@/lib/app/billing";
import { useI18n, type StringKey } from "@/lib/app/i18n";
import { ownAiProblem, useOwnAi } from "@/lib/app/own-ai";
import { OwnAiError, ownAiReady, readPlateWithOwnAi } from "@/lib/app/own-ai-core";
import { getPhoto } from "@/lib/app/photo";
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
  const [forced, setForced] = useState(false);
  const [choice, setChoice] = useState<TierChoice>("2");
  const toast = useToast();
  const own = useOwnAi();
  const [readingPlate, setReadingPlate] = useState(false);
  const plate = async () => {
    if (readingPlate) return;
    if (!ownAiReady(own.config)) {
      toast.show({ message: t("keyNeeded"), action: { label: t("keyOpen"), onPress: () => router.push("/profil") } });
      return;
    }
    const picked = await getPhoto("camera");
    if ("problem" in picked) {
      if (picked.problem === "unavailable") toast.show({ message: t("cameraOff") });
      if (picked.problem === "denied") toast.show({ message: t("cameraDenied") });
      if (picked.problem === "unreadable") toast.show({ message: t("photoUnreadable") });
      return;
    }
    setReadingPlate(true);
    try {
      const reading = await readPlateWithOwnAi(own.config, picked.photo);
      if (reading.watts === null) toast.show({ message: t("plateNothing") });
      else {
        setWatts(String(Math.round(reading.watts)));
        toast.show({ message: t("plateRead", { n: Math.round(reading.watts) }) });
      }
    } catch (error) {
      toast.show({ message: error instanceof OwnAiError ? t("aiScanFailed", { e: ownAiProblem(t, error) }) : t("scanFailed") });
    } finally {
      setReadingPlate(false);
    }
  };
  const auto = applianceTier(parseNumber(watts), parseNumber(hours));
  const tier = forced ? Number(choice) : auto;
  const cost = applianceCost(parseNumber(watts), parseNumber(hours), tier);
  const rows = [
    { label: t("perHour"), value: cost.hour },
    { label: t("perDay"), value: cost.day },
    { label: t("perMonth"), value: cost.month },
  ];

  return (
    <Screen>
      <TopBar title={t("tabAppliances")} />

      <Animated.View entering={enter(0)}>
        <Card>
          <T className="text-[13px] text-muted-foreground">{t("costTitle")}</T>
          <View className="flex-row" style={{ direction: "ltr" }}>
            <RollingNumber value={cost.month.cost} format={(v) => formatAmount(v)} size={40} weight="heavy" unit="DA" color={c.foreground} />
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
        </Card>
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
          <Card>
            <View className="gap-item">
              <View>
                <T className="text-[17px] font-extrabold">{t("tierAuto", { n: tier + 1, p: ltr(formatAmount(ELEC_TIERS[tier].price, 4)) })}</T>
                <T className="text-[13px] text-muted-foreground">
                  {forced ? t("tierForced") : t("tierAutoWhy", { k: ltr(formatAmount(cost.month.kwh, 2)) })}
                </T>
              </View>
              <Toggle
                label={t("tierForce")}
                detail={t("tierForceDetail")}
                value={forced}
                onChange={(on) => {
                  if (on) setChoice(String(auto) as TierChoice);
                  setForced(on);
                }}
              />
              {forced ? (
                <Segmented
                  options={[
                    { label: `${t("tier")} 1`, value: "0" },
                    { label: `${t("tier")} 2`, value: "1" },
                    { label: `${t("tier")} 3`, value: "2" },
                  ]}
                  value={choice}
                  onChange={setChoice}
                />
              ) : null}
            </View>
          </Card>
        </View>
        </View>
      </Animated.View>

      <View className="gap-stack">
        <T className="text-[17px] font-extrabold">{t("presets")}</T>
        <View className="flex-row flex-wrap gap-item">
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
                className="px-4"
                fill={{ borderRadius: 22, backgroundColor: c.card, boxShadow: selected ? c.shadowInset : c.shadowSmall }}
              >
                <Text className={selected ? "text-[15px] font-bold text-primary" : "text-[15px] font-semibold text-foreground"}>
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
