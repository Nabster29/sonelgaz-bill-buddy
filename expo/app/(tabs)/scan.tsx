import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { View } from "react-native";

import { Glass, Line, PrimaryButton, QuietButton, Screen, T, TopBar } from "@/components/app/ui";
import { SegmentedControl } from "@/components/native";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { useToast } from "@/components/ui/Toast";
import { scanInvoice, type ScanInvoiceOutput } from "@/lib/api.gen";
import { computeBill, FIXED_DUTY, formatAmount, HOUSING_TAX, ltr } from "@/lib/app/billing";
import { useI18n } from "@/lib/app/i18n";
import { getPhoto } from "@/lib/app/photo";
import { addBill, currentQuarterLabel, removeBill } from "@/lib/app/store";
import { success } from "@/lib/haptics";
import { isBackendAvailable } from "@/lib/lovable-api";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Provider = "gemini" | "openai" | "claude";
type Status = { kind: "idle" } | { kind: "reading" } | { kind: "failed"; message: string } | { kind: "done"; reading: ScanInvoiceOutput };

// A printed total within one dinar of the calculation counts as matching: bills round each line.
const TOLERANCE = 1;

export default function ScanScreen() {
  const c = useThemeColors();
  const { t } = useI18n();
  const toast = useToast();
  const { session, loading } = useSession();
  const [provider, setProvider] = useState<Provider>("gemini");
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const scan = async (source: "camera" | "library") => {
    if (!isBackendAvailable()) return toast.show({ message: t("backendOff") });
    const picked = await getPhoto(source);
    if ("problem" in picked) {
      if (picked.problem === "unavailable") toast.show({ message: t("cameraOff") });
      if (picked.problem === "denied") toast.show({ message: t("cameraDenied") });
      if (picked.problem === "unreadable") toast.show({ message: t("photoUnreadable") });
      return;
    }
    setStatus({ kind: "reading" });
    try {
      const reading = await scanInvoice({ ...picked.photo, provider });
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
    } catch {
      setStatus({ kind: "failed", message: t("scanFailed") });
    }
  };

  const reading = status.kind === "done" ? status.reading : null;
  const bill = reading
    ? computeBill({ kwh: reading.kwh ?? 0, th: reading.th ?? 0, fixedDuty: FIXED_DUTY.current, housingTax: HOUSING_TAX.current, cash: true })
    : null;
  const gap = reading && bill && reading.printedTotal !== null ? reading.printedTotal - bill.total : null;
  const off = gap !== null && Math.abs(gap) > TOLERANCE;

  return (
    <Screen>
      <TopBar title={t("tabScan")} />

      {!loading && !session ? (
        <Glass strong>
          <View className="items-center gap-item py-stack">
            <SymbolView {...symbolProps("lock.fill")} size={32} tintColor={c.primary} />
            <T center className="text-[17px] font-semibold">
              {t("signInNeeded")}
            </T>
            <T center className="text-muted-foreground">
              {t("signInDetail")}
            </T>
            <View className="self-stretch">
              <PrimaryButton label={t("signIn")} onPress={() => router.push("/profil")} />
            </View>
          </View>
        </Glass>
      ) : (
        <>
          <T className="text-muted-foreground">{t("scanIntro")}</T>

          {status.kind === "reading" ? (
            <Glass strong>
              <View className="gap-item">
                <T className="text-[13px] text-muted-foreground">{t("reading")}</T>
                <View className="h-[44px] w-[220px] rounded-control bg-muted" />
                <View className="h-[16px] rounded-control bg-muted" />
                <View className="h-[16px] w-[180px] rounded-control bg-muted" />
              </View>
            </Glass>
          ) : null}

          {status.kind === "failed" ? (
            <Glass>
              <View className="flex-row items-center gap-item">
                <SymbolView {...symbolProps("exclamationmark.triangle.fill")} size={20} tintColor={c.elec} />
                <T className="flex-1">{status.message}</T>
              </View>
            </Glass>
          ) : null}

          {reading && bill ? (
            <Glass strong>
              <T className="text-[13px] text-muted-foreground">{t("recomputed")}</T>
              <View className="flex-row" style={{ direction: "ltr" }}>
                <RollingNumber value={bill.total} format={(v) => formatAmount(v)} size={44} unit="DA" color={c.primary} />
              </View>
              <View className="mt-item">
                <Line dot={c.elec} label={t("electricity")} value={reading.kwh === null ? "—" : `${formatAmount(reading.kwh, 0)} kWh`} />
                <Line dot={c.gas} label={t("gas")} value={reading.th === null ? "—" : `${formatAmount(reading.th, 0)} Th`} />
                <Line label={t("printedTotal")} value={reading.printedTotal === null ? "—" : `${formatAmount(reading.printedTotal)} DA`} />
                {gap !== null ? <Line strong label={t("gap")} value={`${gap > 0 ? "+" : ""}${formatAmount(gap)} DA`} /> : null}
              </View>
              <View
                className="mt-item min-h-[44px] flex-row items-center gap-stack rounded-control px-3 py-2"
                style={{ backgroundColor: off ? "rgba(255,210,63,0.14)" : c.glass }}
              >
                <SymbolView
                  {...symbolProps(off ? "exclamationmark.triangle.fill" : "checkmark.circle.fill")}
                  size={18}
                  tintColor={off ? c.elec : c.primary}
                />
                <T className="flex-1 text-[13px]">
                  {gap === null ? t("noPrinted") : off ? t("gapAlert", { n: ltr(formatAmount(Math.abs(gap))) }) : t("gapOk")}
                </T>
              </View>
            </Glass>
          ) : null}

          <View className="gap-item">
            <PrimaryButton
              label={status.kind === "failed" ? t("retry") : t("takePhoto")}
              onPress={() => scan("camera")}
              disabled={status.kind === "reading" || loading}
            />
            <View className="flex-row">
              <QuietButton icon="photo" label={t("choosePhoto")} onPress={() => (status.kind === "reading" ? undefined : scan("library"))} />
            </View>
          </View>

          <View className="gap-stack">
            <T className="text-[13px] text-muted-foreground">{t("aiModel")}</T>
            <SegmentedControl<Provider>
              options={[
                { label: "Gemini", value: "gemini" },
                { label: "OpenAI", value: "openai" },
                { label: "Claude", value: "claude" },
              ]}
              value={provider}
              onChange={setProvider}
            />
          </View>
        </>
      )}
    </Screen>
  );
}
