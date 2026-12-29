import { useState } from "react";
import { View } from "react-native";

import { Card, CountUp, Field, Gauge, IconTile, Line, PrimaryButton, Segmented, Stagger, T, TierBar } from "@/components/app/ui";
import { Toggle } from "@/components/native";
import { useToast } from "@/components/ui/Toast";
import { computeWaterBill, formatAmount, indexWentBack, ltr, m3FromIndex, parseNumber, WATER_TIER2_END, WATER_TIERS } from "@/lib/app/billing";
import { useI18n } from "@/lib/app/i18n";
import { addBill, currentQuarterLabel, removeBill } from "@/lib/app/store";
import { success } from "@/lib/haptics";
import { useThemeColors } from "@/lib/theme";

type Mode = "consumption" | "index";

/** What the person typed for the water bill, kept by the Calcul screen so it survives a look at the other service. */
export function useWaterForm() {
  const [mode, setMode] = useState<Mode>("consumption");
  const [m3Text, setM3Text] = useState("40");
  const [oldIndex, setOldIndex] = useState("1250");
  const [newIndex, setNewIndex] = useState("1290");
  const [cash, setCash] = useState(true);
  const [period, setPeriod] = useState(currentQuarterLabel());
  return { mode, setMode, m3Text, setM3Text, oldIndex, setOldIndex, newIndex, setNewIndex, cash, setCash, period, setPeriod };
}

/** The water (ADE) bill on the Calcul screen: the total in the gauge, the inputs, and every line of the calculation. */
export function WaterCalc({ form }: { form: ReturnType<typeof useWaterForm> }) {
  const c = useThemeColors();
  const { t, rtl } = useI18n();
  const toast = useToast();
  const { mode, cash, period } = form;

  const m3 = mode === "consumption" ? parseNumber(form.m3Text) : m3FromIndex(parseNumber(form.oldIndex), parseNumber(form.newIndex));
  const bill = computeWaterBill({ m3, cash });
  const back = mode === "index" && indexWentBack(parseNumber(form.oldIndex), parseNumber(form.newIndex));
  const da = (n: number) => `${ltr(formatAmount(n))} ${t("da")}`;
  const label = period.trim() || currentQuarterLabel();
  const tierLines = (name: string, amounts: number[], price: (i: number) => number) =>
    bill.parts.flatMap((q, i) =>
      q > 0
        ? [
            <Line
              key={`${name}${i}`}
              small
              label={`${name} — ${t("tier")} ${i + 1} : ${ltr(`${formatAmount(q, Number.isInteger(q) ? 0 : 2)} m³ × ${formatAmount(price(i))} ${t("da")}`)}`}
              value={da(amounts[i])}
            />,
          ]
        : [],
    );

  const save = () => {
    const saved = addBill({ label, kwh: 0, th: 0, m3: Math.round(m3 * 100) / 100, amount: Math.round(bill.total * 100) / 100 });
    success();
    toast.show({ message: t("saved"), action: { label: t("undo"), onPress: () => removeBill(saved.id) } });
  };

  return (
    <>
      <View className="gap-margin">
        <Card style={{ alignItems: "center", paddingVertical: 20 }}>
          <Gauge
            water
            elec={bill.water / bill.total}
            gas={bill.sanitation / bill.total}
            amount={bill.total}
            label={`${t("total")} ${da(bill.total)}. ${t("waterPotable")} ${da(bill.water)}, ${t("sanitation")} ${da(bill.sanitation)}`}
          >
            <T center className="text-[11px] font-bold uppercase text-muted-foreground" style={{ letterSpacing: 1.6 }}>
              {t("total")}
            </T>
            <View className="items-baseline gap-inline" style={{ direction: "ltr", flexDirection: rtl ? "row-reverse" : "row" }}>
              <CountUp value={bill.total} format={(v) => formatAmount(v)} className="text-[28px] font-extrabold text-foreground" style={{ lineHeight: 34 }} />
              <T className="text-[13px] font-semibold text-muted-foreground">{t("da")}</T>
            </View>
            <T center className="text-[13px] font-semibold text-muted-foreground">
              {label}
            </T>
          </Gauge>
        </Card>
        <Card style={{ gap: 12 }}>
          <View className="flex-row items-center gap-stack">
            <IconTile icon="drop.fill" kind="water" size={40} />
            <View className="flex-1">
              <T className="text-[20px] font-extrabold" style={{ lineHeight: 24, fontVariant: ["tabular-nums"] }}>
                {ltr(formatAmount(m3, Number.isInteger(m3) ? 0 : 2))}
              </T>
              <T className="text-[13px] font-semibold text-muted-foreground">{t("m3")}</T>
            </View>
          </View>
          <TierBar parts={bill.parts} limits={[WATER_TIERS[0].upTo, WATER_TIER2_END]} kind="water" label={t("water")} />
        </Card>
      </View>

      <View className="gap-item">
        <Segmented
          options={[
            { label: t("byConsumption"), value: "consumption" },
            { label: t("byIndex"), value: "index" },
          ]}
          value={mode}
          onChange={form.setMode}
        />
        {mode === "consumption" ? (
          <Field label={t("water")} unit={t("m3")} value={form.m3Text} onChangeText={form.setM3Text} />
        ) : (
          <View className="gap-item">
            <T className="text-[13px] font-semibold text-water">{t("water")}</T>
            <View className="flex-row gap-item">
              <Field style={{ flex: 1 }} label={t("oldIndexM3")} value={form.oldIndex} onChangeText={form.setOldIndex} />
              <Field style={{ flex: 1 }} label={t("newIndexM3")} value={form.newIndex} onChangeText={form.setNewIndex} />
            </View>
            {back ? (
              <T accessibilityRole="alert" className="text-[13px] font-semibold text-destructive">
                {t("indexBelow")}
              </T>
            ) : null}
          </View>
        )}
      </View>

      <Card>
        <Toggle label={t("cash")} detail={t("cashDetail")} value={cash} onChange={form.setCash} />
      </Card>

      <Card>
        <T className="mb-stack text-[17px] font-extrabold">{t("detail")}</T>
        <Stagger>
          <Line dot={c.waterBright} label={t("waterPotable")} value={da(bill.water)} />
          {tierLines(t("waterPotable"), bill.waterAmounts, (i) => WATER_TIERS[i].water)}
          <Line dot={c.gradWaterSoft[1]} label={t("sanitation")} value={da(bill.sanitation)} />
          {tierLines(t("sanitation"), bill.sanitationAmounts, (i) => WATER_TIERS[i].sanitation)}
          <Line label={t("waterSub")} value={da(bill.waterSubscription)} />
          <Line label={t("sanitationSub")} value={da(bill.sanitationSubscription)} />
          <Line label={t("vat9")} value={da(bill.vat)} />
          <Line label={t("waterMgmt")} value={da(bill.management)} />
          <Line label={t("waterQuality")} value={da(bill.quality)} />
          <Line label={t("waterSaving")} value={da(bill.saving)} />
          <Line strong label={t("net")} value={da(bill.net)} />
          {cash ? <Line label={t("stamp")} value={da(bill.stamp)} /> : null}
          <Line strong label={t("total")} value={da(bill.total)} />
        </Stagger>
        {m3 > WATER_TIER2_END ? <T className="mt-stack text-[13px] text-muted-foreground">{t("waterAbove")}</T> : null}
      </Card>

      <View className="gap-item">
        <Field label={t("period")} value={period} onChangeText={form.setPeriod} keyboard="default" />
        <PrimaryButton label={t("saveBill")} onPress={save} disabled={back} />
      </View>
    </>
  );
}
