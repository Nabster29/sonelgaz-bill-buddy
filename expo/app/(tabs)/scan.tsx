import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { View } from "react-native";

import { ServiceSwitch } from "@/components/app/ServiceSwitch";
import { Card, IconTile, Line, PrimaryButton, QuietButton, Screen, T, TopBar, Well } from "@/components/app/ui";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { useToast } from "@/components/ui/Toast";
import { computeBill, computeWaterBill, FIXED_DUTY, formatAmount, HOUSING_TAX, ltr } from "@/lib/app/billing";
import { useI18n } from "@/lib/app/i18n";
import { ownAiProblem, useOwnAi } from "@/lib/app/own-ai";
import { DEFAULT_MODELS, OwnAiError, ownAiReady, readInvoiceWithOwnAi, readWaterInvoiceWithOwnAi, type InvoiceReading, type WaterReading } from "@/lib/app/own-ai-core";
import { useService } from "@/lib/app/service";
import { getPhoto } from "@/lib/app/photo";
import { addBill, currentQuarterLabel, removeBill } from "@/lib/app/store";
import { success } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Status = { kind: "idle" } | { kind: "reading" } | { kind: "failed"; message: string } | { kind: "done"; reading: InvoiceReading }
  | { kind: "doneWater"; reading: WaterReading };

// A printed total within one dinar of the calculation counts as matching: bills round each line.
const TOLERANCE = 1;

export default function ScanScreen() {
  const c = useThemeColors();
  const { t } = useI18n();
  const toast = useToast();
  // The scan calls the person's own AI straight from the phone: no account, no server of ours in between.
  const own = useOwnAi();
  const ready = ownAiReady(own.config);
  const providerName = own.config.provider === "custom" ? t("aiCustom") : { gemini: "Gemini", openai: "OpenAI", claude: "Claude" }[own.config.provider];
  const modelName = own.config.model.trim() || DEFAULT_MODELS[own.config.provider];
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const service = useService();

  const scan = async (source: "camera" | "library") => {
    const picked = await getPhoto(source);
    if ("problem" in picked) {
      if (picked.problem === "unavailable") toast.show({ message: t("cameraOff") });
      if (picked.problem === "denied") toast.show({ message: t("cameraDenied") });
      if (picked.problem === "unreadable") toast.show({ message: t("photoUnreadable") });
      return;
    }
    setStatus({ kind: "reading" });
    try {
      if (service === "water") {
        const reading = await readWaterInvoiceWithOwnAi(own.config, picked.photo);
        if (reading.m3 === null) return setStatus({ kind: "failed", message: t("scanNothing") });
        setStatus({ kind: "doneWater", reading });
        const saved = addBill({
          label: reading.period ?? currentQuarterLabel(),
          kwh: 0,
          th: 0,
          m3: Math.round(reading.m3 * 100) / 100,
          amount: Math.round((reading.printedTotal ?? computeWaterBill({ m3: reading.m3, cash: true }).total) * 100) / 100,
        });
        success();
        toast.show({ message: t("savedAuto"), action: { label: t("undo"), onPress: () => removeBill(saved.id) } });
        return;
      }
      const reading = await readInvoiceWithOwnAi(own.config, picked.photo);
      if (reading.kwh === null && reading.th === null) return setStatus({ kind: "failed", message: t("scanNothing") });
      setStatus({ kind: "done", reading });
      const total = computeBill({
        kwh: reading.kwh ?? 0,
        th: reading.th ?? 0,
        fixedDuty: FIXED_DUTY.current,
        housingTax: HOUSING_TAX.current,
        cash: true,
      }).total;
      const saved = addBill({
        label: reading.period ?? currentQuarterLabel(),
        kwh: Math.round(reading.kwh ?? 0),
        th: Math.round(reading.th ?? 0),
        amount: Math.round((reading.printedTotal ?? total) * 100) / 100,
      });
      success();
      toast.show({ message: t("savedAuto"), action: { label: t("undo"), onPress: () => removeBill(saved.id) } });
    } catch (error) {
      setStatus({ kind: "failed", message: error instanceof OwnAiError ? t("aiScanFailed", { e: ownAiProblem(t, error) }) : t("scanFailed") });
    }
  };

  const reading = status.kind === "done" ? status.reading : null;
  const bill = reading
    ? computeBill({ kwh: reading.kwh ?? 0, th: reading.th ?? 0, fixedDuty: FIXED_DUTY.current, housingTax: HOUSING_TAX.current, cash: true })
    : null;
  const waterReading = status.kind === "doneWater" ? status.reading : null;
  const waterBill = waterReading ? computeWaterBill({ m3: waterReading.m3 ?? 0, cash: true }) : null;
  const printed = reading?.printedTotal ?? waterReading?.printedTotal ?? null;
  const computed = bill?.total ?? waterBill?.total ?? null;
  const gap = printed !== null && computed !== null ? printed - computed : null;
  const off = gap !== null && Math.abs(gap) > TOLERANCE;

  return (
    <Screen>
      <TopBar title={t("tabScan")} />

      {own.loaded && !ready ? (
        <Card>
          <View className="items-center gap-item py-stack">
            <IconTile icon="key.fill" kind="plain" size={56} />
            <T center className="text-[17px] font-extrabold">
              {t("keyNeeded")}
            </T>
            <T center className="text-muted-foreground">
              {t("keyNeededDetail")}
            </T>
            <View className="self-stretch">
              <PrimaryButton label={t("keyOpen")} onPress={() => router.push("/profil")} />
            </View>
          </View>
        </Card>
      ) : (
        <>
          <ServiceSwitch />
          <T className="text-muted-foreground">{service === "water" ? t("waterScanIntro") : t("scanIntro")}</T>

          {status.kind === "reading" ? (
            <Card>
              <View className="gap-item">
                <T className="text-[13px] text-muted-foreground">{t("reading")}</T>
                <View className="h-[44px] w-[220px] rounded-control bg-muted" />
                <View className="h-[16px] rounded-control bg-muted" />
                <View className="h-[16px] w-[180px] rounded-control bg-muted" />
              </View>
            </Card>
          ) : null}

          {status.kind === "failed" ? (
            <Card>
              <View className="flex-row items-center gap-item">
                <SymbolView {...symbolProps("exclamationmark.triangle.fill")} size={20} tintColor={c.warn} />
                <T className="flex-1">{status.message}</T>
              </View>
            </Card>
          ) : null}

          {computed !== null ? (
            <Card>
              <T className="text-[13px] text-muted-foreground">{t("recomputed")}</T>
              <View className="flex-row" style={{ direction: "ltr" }}>
                <RollingNumber value={computed} format={(v) => formatAmount(v)} size={40} weight="heavy" unit="DA" color={c.foreground} />
              </View>
              <View className="mt-item">
                {reading ? (
                  <>
                    <Line dot={c.elecBright} label={t("electricity")} value={reading.kwh === null ? "—" : `${formatAmount(reading.kwh, 0)} kWh`} />
                    <Line dot={c.gasBright} label={t("gas")} value={reading.th === null ? "—" : `${formatAmount(reading.th, 0)} Th`} />
                  </>
                ) : null}
                {waterReading ? <Line dot={c.waterBright} label={t("water")} value={`${formatAmount(waterReading.m3 ?? 0, Number.isInteger(waterReading.m3) ? 0 : 2)} m³`} /> : null}
                <Line label={t("printedTotal")} value={printed === null ? "—" : `${formatAmount(printed)} DA`} />
                {gap !== null ? <Line strong label={t("gap")} value={`${gap > 0 ? "+" : ""}${formatAmount(gap)} DA`} /> : null}
              </View>
              <Well className="mt-item min-h-[44px] flex-row items-center gap-stack px-3 py-2">
                <SymbolView
                  {...symbolProps(off ? "exclamationmark.triangle.fill" : "checkmark.circle.fill")}
                  size={18}
                  tintColor={off ? c.warn : c.primary}
                />
                <T className="flex-1 text-[13px]">
                  {gap === null ? t("noPrinted") : off ? t("gapAlert", { n: ltr(formatAmount(Math.abs(gap))) }) : t("gapOk")}
                </T>
              </Well>
            </Card>
          ) : null}

          <View className="gap-item">
            <PrimaryButton
              label={status.kind === "failed" ? t("retry") : t("takePhoto")}
              onPress={() => scan("camera")}
              disabled={status.kind === "reading" || !own.loaded}
            />
            <View className="flex-row">
              <QuietButton icon="photo" label={t("choosePhoto")} onPress={() => (status.kind === "reading" ? undefined : scan("library"))} />
            </View>
          </View>

          <T className="text-[13px] text-muted-foreground">
            {t("scanWith", { n: ltr(`${providerName} · ${modelName}`) })}
          </T>
        </>
      )}
    </Screen>
  );
}
