import { useState } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";

import { Card, CountUp, Field, Gauge, IconTile, Line, PrimaryButton, Screen, Segmented, Stagger, T, TierBar, TopBar } from "@/components/app/ui";
import { ServiceSwitch } from "@/components/app/ServiceSwitch";
import { useWaterForm, WaterCalc } from "@/components/app/WaterCalc";
import { Toggle } from "@/components/native";
import { useToast } from "@/components/ui/Toast";
import {
  computeBill,
  ELEC_TIERS,
  FIXED_DUTY,
  formatAmount,
  GAS_TIERS,
  HOUSING_TAX,
  indexWentBack,
  kwhFromIndex,
  ltr,
  parseNumber,
  thFromIndex,
} from "@/lib/app/billing";
import { useI18n } from "@/lib/app/i18n";
import { useService } from "@/lib/app/service";
import { addBill, currentQuarterLabel, removeBill } from "@/lib/app/store";
import { success } from "@/lib/haptics";
import { useEntrance } from "@/lib/motion";
import { useThemeColors } from "@/lib/theme";

type Mode = "consumption" | "index";
type Rate = "old" | "current";

export default function CalcScreen() {
  const c = useThemeColors();
  const { t, rtl } = useI18n();
  const toast = useToast();
  const enter = useEntrance("calc");
  const service = useService();
  const water = useWaterForm();
  const [mode, setMode] = useState<Mode>("consumption");
  const [kwhText, setKwhText] = useState("540");
  const [thText, setThText] = useState("6138");
  const [elecOld, setElecOld] = useState("12450");
  const [elecNew, setElecNew] = useState("12990");
  const [coef, setCoef] = useState("1");
  const [gasOld, setGasOld] = useState("3210");
  const [gasNew, setGasNew] = useState("3892");
  const [pcs, setPcs] = useState("9");
  const [duty, setDuty] = useState<Rate>("current");
  const [tax, setTax] = useState<Rate>("current");
  const [cash, setCash] = useState(true);
  const [period, setPeriod] = useState(currentQuarterLabel());

  const kwh =
    mode === "consumption" ? parseNumber(kwhText) : kwhFromIndex(parseNumber(elecOld), parseNumber(elecNew), parseNumber(coef));
  const th = mode === "consumption" ? parseNumber(thText) : thFromIndex(parseNumber(gasOld), parseNumber(gasNew), parseNumber(pcs));
  const bill = computeBill({ kwh, th, fixedDuty: FIXED_DUTY[duty], housingTax: HOUSING_TAX[tax], cash });
  const da = (n: number) => `${ltr(formatAmount(n))} ${t("da")}`;
  const elecBack = mode === "index" && indexWentBack(parseNumber(elecOld), parseNumber(elecNew));
  const gasBack = mode === "index" && indexWentBack(parseNumber(gasOld), parseNumber(gasNew));
  const tierLines = (energy: string, unit: string, parts: number[], amounts: number[], prices: readonly { price: number }[]) =>
    parts.flatMap((q, i) =>
      q > 0
        ? [
            <Line
              key={`${unit}${i}`}
              small
              label={`${energy} — ${t("tier")} ${i + 1} : ${ltr(`${formatAmount(q, Number.isInteger(q) ? 0 : 2)} ${unit} × ${formatAmount(prices[i].price, 4)} ${t("da")}`)}`}
              value={da(amounts[i])}
            />,
          ]
        : [],
    );

  const save = () => {
    const saved = addBill({ label: period.trim() || currentQuarterLabel(), kwh: Math.round(kwh), th: Math.round(th), amount: Math.round(bill.total * 100) / 100 });
    success();
    toast.show({ message: t("saved"), action: { label: t("undo"), onPress: () => removeBill(saved.id) } });
  };

  return (
    <Screen>
      <TopBar title={t("tabCalc")} />
      <ServiceSwitch />

      {service === "water" ? (
        <WaterCalc form={water} />
      ) : (
        <>
      <Animated.View entering={enter(0)}>
        <View className="gap-margin">
          <Card style={{ alignItems: "center", paddingVertical: 20 }}>
            <Gauge
              elec={bill.htElec / bill.total}
              gas={bill.htGas / bill.total}
              amount={bill.total}
              label={`${t("total")} ${da(bill.total)}. ${t("electricity")} ${da(bill.htElec)}, ${t("gas")} ${da(bill.htGas)}`}
            >
              <T center className="text-[11px] font-bold uppercase text-muted-foreground" style={{ letterSpacing: 1.6 }}>
                {t("total")}
              </T>
              <View className="items-baseline gap-inline" style={{ direction: "ltr", flexDirection: rtl ? "row-reverse" : "row" }}>
                <CountUp value={bill.total} format={(v) => formatAmount(v)} className="text-[28px] font-extrabold text-foreground" style={{ lineHeight: 34 }} />
                <T className="text-[13px] font-semibold text-muted-foreground">{t("da")}</T>
              </View>
              <T center className="text-[13px] font-semibold text-muted-foreground">
                {period.trim() || currentQuarterLabel()}
              </T>
            </Gauge>
          </Card>
          <View className="flex-row gap-inset">
            <Card style={{ flex: 1, gap: 12 }}>
              <View className="flex-row items-center gap-stack">
                <IconTile icon="bolt.fill" kind="elec" size={40} />
                <View className="flex-1">
                  <T className="text-[20px] font-extrabold" style={{ lineHeight: 24, fontVariant: ["tabular-nums"] }}>
                    {ltr(formatAmount(kwh, 0))}
                  </T>
                  <T className="text-[13px] font-semibold text-muted-foreground">{t("kwh")}</T>
                </View>
              </View>
              <TierBar parts={bill.elecParts} limits={[ELEC_TIERS[0].upTo, ELEC_TIERS[1].upTo]} kind="elec" label={t("electricity")} />
            </Card>
            <Card style={{ flex: 1, gap: 12 }}>
              <View className="flex-row items-center gap-stack">
                <IconTile icon="flame.fill" kind="gas" size={40} />
                <View className="flex-1">
                  <T className="text-[20px] font-extrabold" style={{ lineHeight: 24, fontVariant: ["tabular-nums"] }}>
                    {ltr(formatAmount(th, 0))}
                  </T>
                  <T className="text-[13px] font-semibold text-muted-foreground">{t("th")}</T>
                </View>
              </View>
              <TierBar parts={bill.gasParts} limits={[GAS_TIERS[0].upTo, GAS_TIERS[1].upTo]} kind="gas" label={t("gas")} />
            </Card>
          </View>
        </View>
      </Animated.View>

      <Animated.View entering={enter(1)}>
        <View className="gap-item">
        <Segmented
          options={[
            { label: t("byConsumption"), value: "consumption" },
            { label: t("byIndex"), value: "index" },
          ]}
          value={mode}
          onChange={setMode}
        />
        {mode === "consumption" ? (
          <View className="flex-row gap-item">
            <Field style={{ flex: 1 }} label={t("electricity")} unit={t("kwh")} value={kwhText} onChangeText={setKwhText} />
            <Field style={{ flex: 1 }} label={t("gas")} unit={t("th")} value={thText} onChangeText={setThText} />
          </View>
        ) : (
          <View className="gap-item">
            <T className="text-[13px] font-semibold text-elec">{t("electricity")}</T>
            <View className="flex-row gap-item">
              <Field style={{ flex: 1 }} label={t("oldIndex")} value={elecOld} onChangeText={setElecOld} />
              <Field style={{ flex: 1 }} label={t("newIndex")} value={elecNew} onChangeText={setElecNew} />
              <Field style={{ width: 84 }} label={t("coefficient")} value={coef} onChangeText={setCoef} />
            </View>
            {elecBack ? (
              <T accessibilityRole="alert" className="text-[13px] font-semibold text-destructive">
                {t("indexBelow")}
              </T>
            ) : null}
            <T className="text-[13px] font-semibold text-gas">{t("gas")}</T>
            <View className="flex-row gap-item">
              <Field style={{ flex: 1 }} label={t("oldIndexM3")} value={gasOld} onChangeText={setGasOld} />
              <Field style={{ flex: 1 }} label={t("newIndexM3")} value={gasNew} onChangeText={setGasNew} />
              <Field style={{ width: 84 }} label={t("pcs")} value={pcs} onChangeText={setPcs} />
            </View>
            {gasBack ? (
              <T accessibilityRole="alert" className="text-[13px] font-semibold text-destructive">
                {t("indexBelow")}
              </T>
            ) : null}
          </View>
        )}
        </View>
      </Animated.View>

      <Animated.View entering={enter(2)}>
        <Card>
          <View className="gap-item">
            <View className="gap-stack">
              <T className="text-[13px] text-muted-foreground">{t("fixedDuty")}</T>
              <Segmented
                options={[
                  { label: `${t("old")} · ${ltr("100")} ${t("da")}`, value: "old" },
                  { label: `${t("current")} · ${ltr("200")} ${t("da")}`, value: "current" },
                ]}
                value={duty}
                onChange={setDuty}
              />
            </View>
            <View className="gap-stack">
              <T className="text-[13px] text-muted-foreground">{t("housingTax")}</T>
              <Segmented
                options={[
                  { label: `${t("old")} · ${ltr("150")} ${t("da")}`, value: "old" },
                  { label: `${t("current")} · ${ltr("200")} ${t("da")}`, value: "current" },
                ]}
                value={tax}
                onChange={setTax}
              />
            </View>
            <Toggle label={t("cash")} detail={t("cashDetail")} value={cash} onChange={setCash} />
          </View>
        </Card>
      </Animated.View>

      <Card>
        <T className="mb-stack text-[17px] font-extrabold">{t("detail")}</T>
        <Stagger>
          <Line dot={c.elecBright} label={t("htElec")} value={da(bill.htElec)} />
          {tierLines(t("electricity"), t("kwh"), bill.elecParts, bill.elecHT, ELEC_TIERS)}
          <Line dot={c.gasBright} label={t("htGas")} value={da(bill.htGas)} />
          {tierLines(t("gas"), t("th"), bill.gasParts, bill.gasHT, GAS_TIERS)}
          <Line label={t("subscription")} value={da(bill.subscription)} />
          <Line strong label={t("ht")} value={da(bill.ht)} />
          <Line label={t("vat9")} value={da(bill.vat9)} />
          <Line label={t("vat19")} value={da(bill.vat19)} />
          <Line label={t("fixedDuty")} value={da(bill.fixedDuty)} />
          <Line label={t("housingTax")} value={da(bill.housingTax)} />
          <Line strong label={t("net")} value={da(bill.net)} />
          {cash ? <Line label={t("stamp")} value={da(bill.stamp)} /> : null}
          <Line strong label={t("total")} value={da(bill.total)} />
        </Stagger>
      </Card>

      <View className="gap-item">
        <Field label={t("period")} value={period} onChangeText={setPeriod} keyboard="default" />
        <PrimaryButton label={t("saveBill")} onPress={save} disabled={elecBack || gasBack} />
      </View>
        </>
      )}

      <T center className="text-[13px] text-muted-foreground">
        {t("independent")}
      </T>
    </Screen>
  );
}
