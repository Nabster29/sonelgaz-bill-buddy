import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";

import { ServiceSwitch } from "@/components/app/ServiceSwitch";
import { Card, Field, GradientBar, IconTile, Screen, T, TierBar, TopBar, Well } from "@/components/app/ui";
import { DateField } from "@/components/native";
import { RollingNumber } from "@/components/ui/RollingNumber";
import {
  computeBill,
  computeWaterBill,
  m3FromIndex,
  WATER_TIER2_END,
  WATER_TIERS,
  type Step,
  daysBetween,
  ELEC_TIERS,
  FIXED_DUTY,
  formatAmount,
  GAS_TIERS,
  HOUSING_TAX,
  kwhFromIndex,
  ltr,
  parseNumber,
  projectConsumption,
  splitTiers,
  thFromIndex,
  tierIndex,
  tierWarning,
} from "@/lib/app/billing";
import { useI18n, type Translate } from "@/lib/app/i18n";
import { useService } from "@/lib/app/service";
import { useEntrance } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

const DAY = 86_400_000;

function Projection({
  title,
  unit,
  kind,
  soFar,
  projected,
  tiers,
  limits,
  t,
}: {
  title: string;
  unit: string;
  kind: "elec" | "gas" | "water";
  soFar: number;
  projected: number;
  tiers: readonly Step[];
  /** Where the first two tiers end, for the bar. */
  limits: number[];
  t: Translate;
}) {
  const c = useThemeColors();
  const warning = tierWarning(projected, tiers);
  const alert = warning.kind !== "none";
  const message =
    warning.kind === "top"
      ? t("topTier")
      : warning.kind === "near"
        ? t("nearTier", { n: ltr(formatAmount(warning.remaining, 0)), u: unit, t: warning.nextTier + 1 })
        : t("calm", { t: tierIndex(projected, tiers) + 1 });
  return (
    <Card>
      <View className="gap-stack">
        <View className="flex-row items-center gap-stack">
          <IconTile icon={kind === "elec" ? "bolt.fill" : kind === "gas" ? "flame.fill" : "drop.fill"} kind={kind} size={36} />
          <T className="flex-1 text-[17px] font-extrabold">{title}</T>
          <T className="text-[13px] text-muted-foreground">
            {t("tier")} {tierIndex(projected, tiers) + 1}
          </T>
        </View>
        <View className="flex-row" style={{ direction: "ltr" }}>
          <RollingNumber value={Math.round(projected)} format={(v) => formatAmount(v, 0)} size={34} weight="heavy" unit={unit} color={kind === "elec" ? c.elec : kind === "gas" ? c.gas : c.water} />
        </View>
        <TierBar parts={splitTiers(projected, tiers)} limits={limits} kind={kind} label={title} />
        <T className="text-[13px] text-muted-foreground">
          {ltr(formatAmount(soFar, 0))} {unit} {t("soFar")}
        </T>
        <Well className="min-h-[44px] flex-row items-center gap-stack px-3 py-2">
          <SymbolView
            {...symbolProps(alert ? "exclamationmark.triangle.fill" : "checkmark.circle.fill")}
            size={18}
            tintColor={alert ? c.warn : c.primary}
          />
          <T className="flex-1 text-[13px]">{message}</T>
        </Well>
      </View>
    </Card>
  );
}

export default function EstimateScreen() {
  const c = useThemeColors();
  const { t } = useI18n();
  const enter = useEntrance("estimate");
  const [elecLast, setElecLast] = useState("12990");
  const [elecNow, setElecNow] = useState("13140");
  const [gasLast, setGasLast] = useState("3892");
  const [gasNow, setGasNow] = useState("3960");
  const [waterLast, setWaterLast] = useState("1290");
  const [waterNow, setWaterNow] = useState("1312");
  const service = useService();
  const [start, setStart] = useState(() => new Date(Date.now() - 52 * DAY));
  const [next, setNext] = useState(() => new Date(Date.now() + 38 * DAY));

  const total = daysBetween(start, next);
  const elapsed = Math.min(total, daysBetween(start, new Date()));
  const valid = total > 0;
  const kwhSoFar = kwhFromIndex(parseNumber(elecLast), parseNumber(elecNow));
  const thSoFar = thFromIndex(parseNumber(gasLast), parseNumber(gasNow));
  const kwh = projectConsumption(kwhSoFar, elapsed, total);
  const th = projectConsumption(thSoFar, elapsed, total);
  const m3SoFar = m3FromIndex(parseNumber(waterLast), parseNumber(waterNow));
  const m3 = projectConsumption(m3SoFar, elapsed, total);
  const bill =
    service === "water" ? computeWaterBill({ m3, cash: true }) : computeBill({ kwh, th, fixedDuty: FIXED_DUTY.current, housingTax: HOUSING_TAX.current, cash: true });

  return (
    <Screen>
      <TopBar title={t("tabEstimate")} />
      <ServiceSwitch />

      <Animated.View entering={enter(0)}>
        <Card>
          <T className="text-[13px] text-muted-foreground">{t("estimated")}</T>
          <View className="flex-row" style={{ direction: "ltr" }}>
            <RollingNumber value={valid ? bill.total : 0} format={(v) => formatAmount(v)} size={40} weight="heavy" unit="DA" color={c.foreground} />
          </View>
          <T className="mt-stack text-[13px] text-muted-foreground">
            {valid ? t("dayOf", { a: Math.max(0, elapsed), b: total }) : t("datesInvalid")}
          </T>
          {valid ? (
            <View className="mt-stack">
              <GradientBar share={Math.max(0, elapsed) / total} />
            </View>
          ) : null}
        </Card>
      </Animated.View>

      <Animated.View entering={enter(1)}>
        <View className="gap-margin">
        {service === "water" ? (
          <Projection title={t("water")} unit={t("m3")} kind="water" soFar={m3SoFar} projected={m3} tiers={WATER_TIERS} limits={[WATER_TIERS[0].upTo, WATER_TIER2_END]} t={t} />
        ) : (
          <>
            <Projection title={t("electricity")} unit={t("kwh")} kind="elec" soFar={kwhSoFar} projected={kwh} tiers={ELEC_TIERS} limits={[ELEC_TIERS[0].upTo, ELEC_TIERS[1].upTo]} t={t} />
            <Projection title={t("gas")} unit={t("th")} kind="gas" soFar={thSoFar} projected={th} tiers={GAS_TIERS} limits={[GAS_TIERS[0].upTo, GAS_TIERS[1].upTo]} t={t} />
          </>
        )}
        </View>
      </Animated.View>

      <Card>
        <View className="gap-stack">
          <DateField label={t("periodStart")} value={start} onChange={setStart} />
          <DateField label={t("nextReading")} value={next} onChange={setNext} />
        </View>
      </Card>

      {service === "water" ? (
        <View className="gap-item">
          <T className="text-[13px] font-bold text-water">{t("water")} (m³)</T>
          <View className="flex-row gap-item">
            <Field style={{ flex: 1 }} label={t("lastIndex")} value={waterLast} onChangeText={setWaterLast} />
            <Field style={{ flex: 1 }} label={t("currentIndex")} value={waterNow} onChangeText={setWaterNow} />
          </View>
        </View>
      ) : (
      <View className="gap-item">
        <T className="text-[13px] font-bold text-elec">{t("electricity")}</T>
        <View className="flex-row gap-item">
          <Field style={{ flex: 1 }} label={t("lastIndex")} value={elecLast} onChangeText={setElecLast} />
          <Field style={{ flex: 1 }} label={t("currentIndex")} value={elecNow} onChangeText={setElecNow} />
        </View>
        <T className="text-[13px] font-bold text-gas">{t("gas")} (m³)</T>
        <View className="flex-row gap-item">
          <Field style={{ flex: 1 }} label={t("lastIndex")} value={gasLast} onChangeText={setGasLast} />
          <Field style={{ flex: 1 }} label={t("currentIndex")} value={gasNow} onChangeText={setGasNow} />
        </View>
      </View>
      )}
    </Screen>
  );
}
