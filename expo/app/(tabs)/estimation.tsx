import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";

import { Field, Glass, Screen, T, TierBar, TopBar } from "@/components/app/ui";
import { DateField } from "@/components/native";
import { RollingNumber } from "@/components/ui/RollingNumber";
import {
  computeBill,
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
  type Tier,
} from "@/lib/app/billing";
import { useI18n, type Translate } from "@/lib/app/i18n";
import { useEntrance } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

const DAY = 86_400_000;

function Projection({
  title,
  unit,
  color,
  soFar,
  projected,
  tiers,
  t,
}: {
  title: string;
  unit: string;
  color: string;
  soFar: number;
  projected: number;
  tiers: readonly Tier[];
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
    <Glass>
      <View className="gap-stack">
        <View className="flex-row items-baseline gap-stack">
          <T className="flex-1 text-[17px] font-semibold">{title}</T>
          <T className="text-[13px] text-muted-foreground">
            {t("tier")} {tierIndex(projected, tiers) + 1}
          </T>
        </View>
        <View className="flex-row" style={{ direction: "ltr" }}>
          <RollingNumber value={Math.round(projected)} format={(v) => formatAmount(v, 0)} size={34} unit={unit} color={color} />
        </View>
        <TierBar parts={splitTiers(projected, tiers)} limits={[tiers[0].upTo, tiers[1].upTo]} color={color} label={title} />
        <T className="text-[13px] text-muted-foreground">
          {ltr(formatAmount(soFar, 0))} {unit} {t("soFar")}
        </T>
        <View
          className="min-h-[44px] flex-row items-center gap-stack rounded-control px-3 py-2"
          style={{ backgroundColor: alert ? "rgba(255,210,63,0.14)" : c.glass }}
        >
          <SymbolView
            {...symbolProps(alert ? "exclamationmark.triangle.fill" : "checkmark.circle.fill")}
            size={18}
            tintColor={alert ? c.elec : c.primary}
          />
          <T className="flex-1 text-[13px]">{message}</T>
        </View>
      </View>
    </Glass>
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
  const [start, setStart] = useState(() => new Date(Date.now() - 52 * DAY));
  const [next, setNext] = useState(() => new Date(Date.now() + 38 * DAY));

  const total = daysBetween(start, next);
  const elapsed = Math.min(total, daysBetween(start, new Date()));
  const valid = total > 0;
  const kwhSoFar = kwhFromIndex(parseNumber(elecLast), parseNumber(elecNow));
  const thSoFar = thFromIndex(parseNumber(gasLast), parseNumber(gasNow));
  const kwh = projectConsumption(kwhSoFar, elapsed, total);
  const th = projectConsumption(thSoFar, elapsed, total);
  const bill = computeBill({ kwh, th, fixedDuty: FIXED_DUTY.current, housingTax: HOUSING_TAX.current, cash: true });

  return (
    <Screen>
      <TopBar title={t("tabEstimate")} />

      <Animated.View entering={enter(0)}>
        <Glass strong>
          <T className="text-[13px] text-muted-foreground">{t("estimated")}</T>
          <View className="flex-row" style={{ direction: "ltr" }}>
            <RollingNumber value={valid ? bill.total : 0} format={(v) => formatAmount(v)} size={44} unit="DA" color={c.primary} />
          </View>
          <T className="mt-stack text-[13px] text-muted-foreground">
            {valid ? t("dayOf", { a: Math.max(0, elapsed), b: total }) : t("datesInvalid")}
          </T>
          {valid ? (
            <View className="mt-stack" style={{ height: 6, borderRadius: 3, backgroundColor: c.glassStrong, overflow: "hidden" }}>
              <View style={{ width: `${Math.round((Math.max(0, elapsed) / total) * 100)}%`, height: 6, borderRadius: 3, backgroundColor: c.primary }} />
            </View>
          ) : null}
        </Glass>
      </Animated.View>

      <Animated.View entering={enter(1)}>
        <View className="gap-inset">
        <Projection title={t("electricity")} unit={t("kwh")} color={c.elec} soFar={kwhSoFar} projected={kwh} tiers={ELEC_TIERS} t={t} />
        <Projection title={t("gas")} unit={t("th")} color={c.gas} soFar={thSoFar} projected={th} tiers={GAS_TIERS} t={t} />
        </View>
      </Animated.View>

      <Glass>
        <View className="gap-stack">
          <DateField label={t("periodStart")} value={start} onChange={setStart} />
          <DateField label={t("nextReading")} value={next} onChange={setNext} />
        </View>
      </Glass>

      <View className="gap-item">
        <T className="text-[13px] font-semibold text-elec">{t("electricity")}</T>
        <View className="flex-row gap-item">
          <Field style={{ flex: 1 }} label={t("lastIndex")} value={elecLast} onChangeText={setElecLast} />
          <Field style={{ flex: 1 }} label={t("currentIndex")} value={elecNow} onChangeText={setElecNow} />
        </View>
        <T className="text-[13px] font-semibold text-gas">{t("gas")} (m³)</T>
        <View className="flex-row gap-item">
          <Field style={{ flex: 1 }} label={t("lastIndex")} value={gasLast} onChangeText={setGasLast} />
          <Field style={{ flex: 1 }} label={t("currentIndex")} value={gasNow} onChangeText={setGasNow} />
        </View>
      </View>
    </Screen>
  );
}
