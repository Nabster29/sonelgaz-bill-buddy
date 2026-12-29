import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { FlatList, Platform, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card, Ground, Press, PrimaryButton, QuietButton, Segmented, T, TopBar } from "@/components/app/ui";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { useToast } from "@/components/ui/Toast";
import { formatAmount, ltr } from "@/lib/app/billing";
import { exportCsv, printHtml } from "@/lib/app/export";
import { useI18n } from "@/lib/app/i18n";
import { removeBill, restoreHistory, useAppState, type SavedBill } from "@/lib/app/store";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { radius, space, useThemeColors } from "@/lib/theme";

type View_ = "consumption" | "amounts";
const CHART_HEIGHT = 120;

function Bars({ bills, view }: { bills: SavedBill[]; view: View_ }) {
  const c = useThemeColors();
  const max = (pick: (b: SavedBill) => number) => Math.max(1, ...bills.map(pick));
  const maxKwh = max((b) => b.kwh);
  const maxTh = max((b) => b.th);
  const maxAmount = max((b) => b.amount);
  const bar = (share: number, colors: readonly [string, string, ...string[]]) => (
    <LinearGradient colors={colors} start={{ x: 0, y: 1 }} end={{ x: 0, y: 0 }} style={{ flex: 1, height: Math.max(4, share * CHART_HEIGHT), borderRadius: 5 }} />
  );
  return (
    // Charts read left to right in both languages, oldest first.
    <View className="flex-row gap-stack" style={{ direction: "ltr" }}>
      {bills.map((b) => (
        <View
          key={b.id}
          className="flex-1 gap-inline"
          accessible
          accessibilityLabel={`${b.label}: ${b.kwh} kWh, ${b.th} Th, ${formatAmount(b.amount)} DA`}
        >
          <View className="flex-row items-end gap-[2px]" style={{ height: CHART_HEIGHT }}>
            {view === "consumption" ? (
              <>
                {bar(b.kwh / maxKwh, c.gradElec)}
                {bar(b.th / maxTh, c.gradGas)}
              </>
            ) : (
              bar(b.amount / maxAmount, c.gradBrand)
            )}
          </View>
          <Text className="text-center text-[11px] text-muted-foreground" numberOfLines={1}>
            {b.label.replace(" 20", " ")}
          </Text>
        </View>
      ))}
    </View>
  );
}

export default function HistoryScreen() {
  const c = useThemeColors();
  const { t, rtl } = useI18n();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const history = useAppState((s) => s.history);
  const [view, setView] = useState<View_>("consumption");
  const recent = history.slice(-8);

  const csv = () =>
    ["Periode;kWh;Th;Montant DA", ...history.map((b) => `${b.label};${b.kwh};${b.th};${b.amount.toFixed(2).replace(".", ",")}`)].join("\n");

  const html = () =>
    `<html><head><meta charset="utf-8"><style>body{font-family:-apple-system,Helvetica,Arial,sans-serif;padding:32px;color:#0b2a2c}h1{font-size:22px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{padding:10px 8px;border-bottom:1px solid #d5e3e1;text-align:right}th:first-child,td:first-child{text-align:left}</style></head><body><h1>Facture DZ — Élec &amp; Gaz</h1><table><tr><th>${t("period")}</th><th>kWh</th><th>Th</th><th>DA</th></tr>${history
      .map((b) => `<tr><td>${b.label}</td><td>${b.kwh}</td><td>${b.th}</td><td>${formatAmount(b.amount)}</td></tr>`)
      .join("")}</table></body></html>`;

  const remove = (bill: SavedBill) => {
    const before = history;
    removeBill(bill.id);
    toast.show({ message: t("deleted"), action: { label: t("undo"), onPress: () => restoreHistory(before) } });
  };

  const header = (
    <View className="gap-margin" style={{ paddingBottom: space.inset }}>
      <TopBar title={t("tabHistory")} />
      {history.length > 0 ? (
        <>
          <Card>
            <View className="gap-item">
              <Segmented
                options={[
                  { label: t("consumption"), value: "consumption" },
                  { label: t("amounts"), value: "amounts" },
                ]}
                value={view}
                onChange={setView}
              />
              <Bars bills={recent} view={view} />
              {view === "consumption" ? (
                <View className="flex-row gap-inset">
                  <View className="flex-row items-center gap-inline">
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.elecBright }} />
                    <T className="text-[13px] text-muted-foreground">{t("electricity")}</T>
                  </View>
                  <View className="flex-row items-center gap-inline">
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.gasBright }} />
                    <T className="text-[13px] text-muted-foreground">{t("gas")}</T>
                  </View>
                </View>
              ) : null}
            </View>
          </Card>
          <View className="flex-row gap-item">
            <QuietButton
              icon="square.and.arrow.up"
              label={t("exportCsv")}
              onPress={async () => {
                if (!(await exportCsv(csv(), "factures-elec-gaz"))) toast.show({ message: t("exportFailed") });
              }}
            />
            <QuietButton
              icon="printer"
              label={t("printPdf")}
              onPress={async () => {
                if (!(await printHtml(html()))) toast.show({ message: t("printSoon") });
              }}
            />
          </View>
          <T className="text-[17px] font-extrabold">{t("bills")}</T>
        </>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <Ground />
      <FlatList
        data={[...history].reverse()}
        keyExtractor={(b) => b.id}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View className="items-center gap-inset py-pause">
            <T center className="text-muted-foreground">
              {t("noBills")}
            </T>
            <PrimaryButton label={t("addFirst")} onPress={() => router.navigate("/")} />
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: space.item }} />}
        contentContainerStyle={[
          readable,
          {
            paddingHorizontal: space.margin,
            paddingTop: Platform.OS === "ios" ? space.item : insets.top + space.item,
            paddingBottom: Platform.OS === "web" ? clearance : space.group,
            direction: rtl ? "rtl" : "ltr",
          },
        ]}
        renderItem={({ item }) => (
          <View
            className="min-h-[68px] flex-row items-center gap-item"
            style={{
              borderRadius: radius.card,
              paddingStart: space.inset,
              paddingEnd: space.inline,
              backgroundColor: c.card,
              boxShadow: c.shadowSmall,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: c.edge,
            }}
          >
            <View className="flex-1 gap-[2px]">
              <T className="text-[17px] font-bold">{item.label}</T>
              <View className="flex-row gap-item">
                <Text className="text-[13px] font-semibold text-elec" style={{ fontVariant: ["tabular-nums"] }}>
                  {ltr(formatAmount(item.kwh, 0))} {t("kwh")}
                </Text>
                <Text className="text-[13px] font-semibold text-gas" style={{ fontVariant: ["tabular-nums"] }}>
                  {ltr(formatAmount(item.th, 0))} {t("th")}
                </Text>
              </View>
            </View>
            <Text className="text-[17px] font-extrabold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {formatAmount(item.amount)} DA
            </Text>
            <Press label={`${t("delete")} ${item.label}`} onPress={() => remove(item)} className="h-[44px] w-[44px]">
              <SymbolView {...symbolProps("trash")} size={18} tintColor={c.mutedForeground} />
            </Press>
          </View>
        )}
      />
    </View>
  );
}
