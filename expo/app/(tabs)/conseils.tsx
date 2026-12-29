import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";

import { Card, IconTile, PrimaryButton, QuietButton, Screen, T, TopBar, Well } from "@/components/app/ui";
import { formatAmount, ltr } from "@/lib/app/billing";
import { useI18n, type StringKey } from "@/lib/app/i18n";
import { averages, historyLines, peaks, projections, tierAlerts, trends, type ServiceKey } from "@/lib/app/insights";
import { ownAiProblem, useOwnAi } from "@/lib/app/own-ai";
import { adviseWithOwnAi, advicePrompt, DEFAULT_MODELS, ownAiReady } from "@/lib/app/own-ai-core";
import { useAppState } from "@/lib/app/store";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

const NAME: Record<ServiceKey, StringKey> = { elec: "electricity", gas: "gas", water: "water" };
const UNIT: Record<ServiceKey, StringKey> = { elec: "kwh", gas: "th", water: "m3" };
const ALWAYS: Record<ServiceKey, StringKey> = { elec: "adviceTierAlwaysElec", gas: "adviceTierAlwaysGas", water: "adviceTierAlwaysWater" };
const ICON = { elec: "bolt.fill", gas: "flame.fill", water: "drop.fill" } as const;
const TEXT: Record<ServiceKey, string> = { elec: "text-elec", gas: "text-gas", water: "text-water" };

/** One advice card: its kind as a small title, then its lines. */
function Advice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <View className="gap-item">
        <T className="text-[17px] font-extrabold">{title}</T>
        {children}
      </View>
    </Card>
  );
}

/** A line of advice about one service: its icon in its color, its name, and what is said about it. */
function ServiceRow({ service, title, children }: { service: ServiceKey; title: string; children: ReactNode }) {
  return (
    <View className="flex-row items-center gap-item">
      <IconTile icon={ICON[service]} kind={service} size={40} />
      <View className="flex-1 gap-[2px]">
        <T className={`text-[13px] font-bold ${TEXT[service]}`}>{title}</T>
        {children}
      </View>
    </View>
  );
}

type Deep = { kind: "idle" } | { kind: "waiting" } | { kind: "failed"; message: string } | { kind: "done"; text: string };

export default function AdviceScreen() {
  const c = useThemeColors();
  const { t, lang } = useI18n();
  const bills = useAppState((s) => s.history);
  const own = useOwnAi();
  const ready = ownAiReady(own.config);
  const [deep, setDeep] = useState<Deep>({ kind: "idle" });

  // Everything below is computed on the phone from the saved bills: no key, no connection.
  const found = useMemo(
    () => ({ averages: averages(bills), trends: trends(bills), peaks: peaks(bills), alerts: tierAlerts(bills), next: projections(bills) }),
    [bills],
  );
  const num = (n: number, decimals = 0) => ltr(formatAmount(n, decimals));
  const providerName = own.config.provider === "custom" ? t("aiCustom") : { gemini: "Gemini", openai: "OpenAI", claude: "Claude" }[own.config.provider];

  const analyse = async () => {
    setDeep({ kind: "waiting" });
    try {
      setDeep({ kind: "done", text: await adviseWithOwnAi(own.config, advicePrompt(lang, historyLines(bills))) });
    } catch (error) {
      setDeep({ kind: "failed", message: t("adviceDeepFailed", { e: ownAiProblem(t, error) }) });
    }
  };

  if (bills.length === 0) {
    return (
      <Screen>
        <TopBar title={t("tabAdvice")} />
        <View className="items-center gap-inset py-pause">
          <T center className="text-muted-foreground">
            {t("adviceEmpty")}
          </T>
          <PrimaryButton label={t("addFirst")} onPress={() => router.navigate("/")} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <TopBar title={t("tabAdvice")} />
      <T className="text-muted-foreground">{t("adviceIntro")}</T>

      <Advice title={t("adviceAvg")}>
        {found.averages.map((a) => (
          <ServiceRow key={a.service} service={a.service} title={t(NAME[a.service])}>
            <T className="text-[15px] font-semibold">{t("adviceAvgLine", { n: num(a.use), u: t(UNIT[a.service]), a: num(a.cost) })}</T>
          </ServiceRow>
        ))}
        <T className="text-[13px] text-muted-foreground">{t("adviceAvgNote")}</T>
      </Advice>

      <Advice title={t("adviceTrend")}>
        {found.trends.length === 0 ? <T className="text-muted-foreground">{t("adviceTrendNone")}</T> : null}
        {found.trends.map((trend) => {
          const percent = Math.round(Math.abs(trend.percent));
          const up = trend.percent > 0;
          return (
            <ServiceRow key={trend.service} service={trend.service} title={t(NAME[trend.service])}>
              <View className="flex-row items-center gap-stack">
                {percent === 0 ? null : (
                  <SymbolView {...symbolProps(up ? "arrow.up" : "arrow.down")} size={16} tintColor={up ? c.warn : c.primary} />
                )}
                <T className="flex-1 text-[15px] font-semibold">
                  {percent === 0
                    ? t("adviceTrendFlat", { y: trend.previous })
                    : t(up ? "adviceTrendUp" : "adviceTrendDown", { p: num(percent), y: trend.previous })}
                </T>
              </View>
            </ServiceRow>
          );
        })}
      </Advice>

      <Advice title={t("advicePeak")}>
        {found.peaks.map((peak) => (
          <ServiceRow key={peak.kind} service={peak.driver} title={t(peak.kind === "water" ? "advicePeakWater" : "advicePeakEnergy")}>
            <T className="text-[17px] font-extrabold">
              {peak.label} · {num(peak.amount, 2)} {t("da")}
            </T>
            {peak.percentAbove >= 1 ? (
              <T className="text-[13px] text-muted-foreground">
                {t("advicePeakWhy", { s: t(NAME[peak.driver]), n: num(peak.use), u: t(UNIT[peak.driver]), p: num(Math.round(peak.percentAbove)) })}
              </T>
            ) : null}
            {peak.season ? <T className="text-[13px] text-muted-foreground">{t(peak.season === "winter" ? "advicePeakWinter" : "advicePeakSummer")}</T> : null}
            {peak.dearM3 > 0 ? <T className="text-[13px] text-muted-foreground">{t("advicePeakDear", { n: num(peak.dearM3) })}</T> : null}
          </ServiceRow>
        ))}
      </Advice>

      <Advice title={t("adviceTier")}>
        {found.alerts.length === 0 ? (
          <Well className="min-h-[44px] flex-row items-center gap-stack px-3 py-2">
            <SymbolView {...symbolProps("checkmark.circle.fill")} size={18} tintColor={c.primary} />
            <T className="flex-1 text-[13px]">{t("adviceTierNone")}</T>
          </Well>
        ) : null}
        {found.alerts.map((alert) => (
          <ServiceRow key={alert.service} service={alert.service} title={t(NAME[alert.service])}>
            <T className="text-[13px] text-muted-foreground">
              {t("adviceTierOver", { k: alert.times, c: alert.count, l: num(alert.limit), u: t(UNIT[alert.service]) })}
            </T>
            <T className="text-[15px] font-semibold">
              {alert.always
                ? t(ALWAYS[alert.service])
                : t("adviceTierSave", { l: num(alert.limit), u: t(UNIT[alert.service]), a: num(alert.saving) })}
            </T>
          </ServiceRow>
        ))}
      </Advice>

      <Advice title={t("adviceNext")}>
        {found.next.map((next) => {
          const detail =
            next.kind === "water"
              ? `${num(next.m3)} ${t("m3")}`
              : `${num(next.kwh)} ${t("kwh")} · ${num(next.th)} ${t("th")}`;
          return (
            <ServiceRow key={next.kind} service={next.kind === "water" ? "water" : "elec"} title={t(next.kind === "water" ? "adviceNextWater" : "adviceNextEnergy", { l: next.label })}>
              <T className="text-[17px] font-extrabold">≈ {num(next.amount)} {t("da")}</T>
              <T className="text-[13px] text-muted-foreground">
                {next.basis === "season" ? t("adviceNextSeason", { q: `T${next.quarter}`, d: detail }) : t("adviceNextAverage", { d: detail })}
              </T>
            </ServiceRow>
          );
        })}
      </Advice>

      <Advice title={t("adviceDeep")}>
        {own.loaded && !ready ? (
          <>
            <T className="text-muted-foreground">{t("adviceDeepNeedsKey")}</T>
            <View className="flex-row">
              <QuietButton icon="key.fill" label={t("keyOpen")} onPress={() => router.push("/profil")} />
            </View>
          </>
        ) : (
          <>
            <T className="text-[13px] text-muted-foreground">
              {t("adviceDeepDetail", { n: ltr(`${providerName} · ${own.config.model.trim() || DEFAULT_MODELS[own.config.provider]}`) })}
            </T>
            {deep.kind === "waiting" ? (
              <View className="gap-stack">
                <T className="text-[13px] text-muted-foreground">{t("adviceDeepWaiting")}</T>
                <View className="h-[16px] rounded-control bg-muted" />
                <View className="h-[16px] rounded-control bg-muted" />
                <View className="h-[16px] w-[180px] rounded-control bg-muted" />
              </View>
            ) : null}
            {deep.kind === "failed" ? (
              <View className="flex-row items-center gap-item">
                <SymbolView {...symbolProps("exclamationmark.triangle.fill")} size={20} tintColor={c.warn} />
                <T className="flex-1">{deep.message}</T>
              </View>
            ) : null}
            {deep.kind === "done" ? (
              <Well className="gap-stack px-3 py-3">
                <T className="text-[13px] font-bold text-muted-foreground">{t("adviceDeepTitle")}</T>
                <T>{deep.text}</T>
              </Well>
            ) : null}
            <PrimaryButton
              label={deep.kind === "failed" ? t("retry") : t("adviceDeep")}
              onPress={analyse}
              disabled={deep.kind === "waiting" || !own.loaded}
            />
          </>
        )}
      </Advice>
    </Screen>
  );
}
