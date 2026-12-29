import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Platform, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, G, Line as SvgLine, LinearGradient as SvgGradient, Path, Stop } from "react-native-svg";

import { ServiceSwitch } from "@/components/app/ServiceSwitch";
import { Card, Ground, Press, PrimaryButton, QuietButton, Segmented, T, TabEnter, TopBar } from "@/components/app/ui";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { useToast } from "@/components/ui/Toast";
import { formatAmount, ltr } from "@/lib/app/billing";
import { HistoryAgentTools } from "@/components/app/AgentTools";
import { chronological } from "@/lib/app/history-order";
import { exportCsv, printHtml } from "@/lib/app/export";
import { useI18n } from "@/lib/app/i18n";
import { useService, type Service } from "@/lib/app/service";
import { isWaterBill, removeBill, restoreHistory, useAppState, type SavedBill } from "@/lib/app/store";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { radius, space, useThemeColors } from "@/lib/theme";

type View_ = "consumption" | "amounts";
const CHART_HEIGHT = 120;

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
// The owner's figures: curves draw in 1.2 s on the filling curve, then the end point pops on the bouncing one.
const DRAW_MS = 1200;
const DRAW_EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
const POP_MS = 400;
const POP_DELAY = 950;
const POP_EASE = Easing.bezier(0.3, 1.4, 0.5, 1);
const SWAP_MS = 350;
const SWAP_SLIDE = 10;
const DOT = 4.5;

type Point = { x: number; y: number };

// A smooth curve that never overshoots a point: each segment eases in and out horizontally.
const curve = (pts: Point[]) =>
  pts.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `C ${(pts[i - 1].x + p.x) / 2} ${pts[i - 1].y} ${(pts[i - 1].x + p.x) / 2} ${p.y} ${p.x} ${p.y}`)).join(" ");

/** Length of that curve, measured along small steps, so its stroke can be drawn from start to end. */
function curveLength(pts: Point[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const mid = (a.x + b.x) / 2;
    let px = a.x;
    let py = a.y;
    for (let step = 1; step <= 24; step++) {
      const t = step / 24;
      const u = 1 - t;
      const qx = u * u * u * a.x + 3 * u * u * t * mid + 3 * u * t * t * mid + t * t * t * b.x;
      const qy = u * u * u * a.y + 3 * u * u * t * a.y + 3 * u * t * t * b.y + t * t * t * b.y;
      total += Math.hypot(qx - px, qy - py);
      px = qx;
      py = qy;
    }
  }
  return total + 2;
}

/** One curve drawing itself from left to right, its area fading in under it, and its last point popping at the end. */
function TrendLine({ pts, color, area, fill, draw, pop }: { pts: Point[]; color: string; area: boolean; fill: string; draw: SharedValue<number>; pop: SharedValue<number> }) {
  const n = pts.length;
  const length = curveLength(pts);
  const stroke = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - draw.value), opacity: draw.value > 0.001 ? 1 : 0 }));
  const under = useAnimatedProps(() => ({ opacity: draw.value }));
  const dot = useAnimatedProps(() => ({ r: Math.max(0, DOT * pop.value), opacity: pop.value > 0.01 ? 1 : 0 }));
  return (
    <G>
      {area && n > 1 ? <AnimatedPath d={`${curve(pts)} L ${pts[n - 1].x} ${CHART_HEIGHT} L ${pts[0].x} ${CHART_HEIGHT} Z`} fill="url(#trendArea)" animatedProps={under} /> : null}
      <AnimatedPath
        d={curve(pts)}
        fill="none"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={`${length} ${length}`}
        animatedProps={stroke}
      />
      <AnimatedCircle cx={pts[n - 1].x} cy={pts[n - 1].y} fill={fill} stroke={color} strokeWidth={2.5} animatedProps={dot} />
    </G>
  );
}

/** The bills as a curve, oldest first: electricity and gas each against its own highest value, or the amounts in orange. */
function Trend({ bills, view, service }: { bills: SavedBill[]; view: View_; service: Service }) {
  const { t } = useI18n();
  const c = useThemeColors();
  const [width, setWidth] = useState(0);
  const n = bills.length;
  const pad = 12;
  // The amounts curve keeps room above it for the latest amount's label.
  const top = view === "amounts" ? 30 : pad;
  // Each point sits over its label, in the middle of its column.
  const x = (i: number) => ((i + 0.5) * width) / n;
  const points = (pick: (b: SavedBill) => number) => {
    const max = Math.max(1, ...bills.map(pick));
    return bills.map((b, i) => ({ x: x(i), y: CHART_HEIGHT - pad - (pick(b) / max) * (CHART_HEIGHT - pad - top) }));
  };
  const water = service === "water";
  // Water keeps its cyan in both views; the electricity and gas amounts stay orange.
  const accent = water ? c.waterBright : c.gasBright;
  const series =
    view === "consumption" && water
      ? [{ pts: points((b) => b.m3 ?? 0), color: c.waterBright, area: true }]
      : view === "consumption"
      ? [
          { pts: points((b) => b.kwh), color: c.elecBright, area: false },
          { pts: points((b) => b.th), color: c.gasBright, area: false },
        ]
      : [{ pts: points((b) => b.amount), color: accent, area: true }];
  const last = series[series.length - 1].pts[n - 1];

  // Plays when the chart first has its width, when the view is switched, when bills change and when the tab is opened.
  const draw = useSharedValue(0);
  const pop = useSharedValue(0);
  const swap = useSharedValue(0);
  const play = useCallback(() => {
    draw.value = 0;
    pop.value = 0;
    swap.value = 0;
    swap.value = withTiming(1, { duration: SWAP_MS, easing: DRAW_EASE });
    draw.value = withTiming(1, { duration: DRAW_MS, easing: DRAW_EASE });
    pop.value = withDelay(POP_DELAY, withTiming(1, { duration: POP_MS, easing: POP_EASE }));
  }, [draw, pop, swap]);
  const ready = width > 0;
  const shape = bills.map((b) => `${b.id}:${b.kwh}:${b.th}:${b.m3 ?? ""}:${b.amount}`).join("|");
  useEffect(() => {
    if (ready) play();
  }, [ready, view, service, shape, play]);
  useFocusEffect(play);
  // The switch between the two views: the chart fades in while sliding a little into place.
  const slide = useAnimatedStyle(() => ({ opacity: swap.value, transform: [{ translateX: (1 - swap.value) * SWAP_SLIDE }] }));
  const tag = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.value), transform: [{ scale: 0.8 + 0.2 * pop.value }] }));
  return (
    // Charts read left to right in both languages, oldest first.
    <View
      className="gap-inline"
      style={{ direction: "ltr" }}
      accessible
      accessibilityLabel={bills.map((b) => (water ? `${b.label}: ${b.m3 ?? 0} m³, ${formatAmount(b.amount)} ${t("da")}` : `${b.label}: ${b.kwh} kWh, ${b.th} Th, ${formatAmount(b.amount)} ${t("da")}`)).join(". ")}
    >
      <View style={{ height: CHART_HEIGHT }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <Animated.View style={slide}>
        {width > 0 ? (
          <Svg width={width} height={CHART_HEIGHT}>
            <Defs>
              <SvgGradient id="trendArea" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={accent} stopOpacity={0.22} />
                <Stop offset="1" stopColor={accent} stopOpacity={0} />
              </SvgGradient>
            </Defs>
            {[0.25, 0.5, 0.75].map((share) => (
              <SvgLine key={share} x1={0} x2={width} y1={CHART_HEIGHT * share} y2={CHART_HEIGHT * share} stroke={c.line} strokeWidth={1} />
            ))}
            {series.map((line) => (
              <TrendLine key={`${service}-${view}-${line.color}`} pts={line.pts} color={line.color} area={line.area} fill={c.card} draw={draw} pop={pop} />
            ))}
          </Svg>
        ) : null}
        </Animated.View>
        {view === "amounts" && width > 0 ? (
          <View style={{ position: "absolute", right: 0, top: last.y - 26 }}>
            <Animated.View style={tag}>
              <Text className={water ? "text-[12px] font-bold text-water" : "text-[12px] font-bold text-gas"} style={{ fontVariant: ["tabular-nums"] }}>
                {ltr(formatAmount(bills[n - 1].amount, 0))} {t("da")}
              </Text>
            </Animated.View>
          </View>
        ) : null}
      </View>
      {n > 8 ? (
        // Past eight points the columns are too narrow for every label: every other one is written, the latest
        // included, each centered under its point and free to be wider than its column.
        <View style={{ height: 16 }}>
          {bills.map((b, i) =>
            (n - 1 - i) % 2 === 0 && width > 0 ? (
              <Text key={b.id} className="text-center text-[11px] text-muted-foreground" numberOfLines={1} style={{ position: "absolute", width: 44, left: x(i) - 22 }}>
                {b.label.replace(" 20", " ")}
              </Text>
            ) : null,
          )}
        </View>
      ) : (
        <View className="flex-row">
          {bills.map((b) => (
            <Text key={b.id} className="flex-1 text-center text-[11px] text-muted-foreground" numberOfLines={1}>
              {b.label.replace(" 20", " ")}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

export default function HistoryScreen() {
  const c = useThemeColors();
  const { t, rtl } = useI18n();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const saved = useAppState((s) => s.history);
  const service = useService();
  const water = service === "water";
  // Each service has its own bills, curve and export.
  const history = useMemo(() => chronological(saved.filter((b) => isWaterBill(b) === water)), [saved, water]);
  const [view, setView] = useState<View_>("consumption");
  // The curve shows the latest bills: eight for electricity and gas, twelve (three years) for water.
  const recent = history.slice(water ? -12 : -8);

  const csv = () =>
    water
      ? ["Periode;m3;Montant DA", ...history.map((b) => `${b.label};${String(b.m3 ?? 0).replace(".", ",")};${b.amount.toFixed(2).replace(".", ",")}`)].join("\n")
      : ["Periode;kWh;Th;Montant DA", ...history.map((b) => `${b.label};${b.kwh};${b.th};${b.amount.toFixed(2).replace(".", ",")}`)].join("\n");

  const html = () =>
    `<html><head><meta charset="utf-8"><style>body{font-family:-apple-system,Helvetica,Arial,sans-serif;padding:32px;color:#0b2a2c}h1{font-size:22px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{padding:10px 8px;border-bottom:1px solid #d5e3e1;text-align:right}th:first-child,td:first-child{text-align:left}</style></head><body><h1>Facture DZ — Élec &amp; Gaz</h1><table><tr><th>${t("period")}</th>${water ? "<th>m³</th>" : "<th>kWh</th><th>Th</th>"}<th>DA</th></tr>${history
      .map((b) => `<tr><td>${b.label}</td>${water ? `<td>${b.m3 ?? 0}</td>` : `<td>${b.kwh}</td><td>${b.th}</td>`}<td>${formatAmount(b.amount)}</td></tr>`)
      .join("")}</table></body></html>`;

  const remove = (bill: SavedBill) => {
    const before = saved;
    removeBill(bill.id);
    toast.show({ message: t("deleted"), action: { label: t("undo"), onPress: () => restoreHistory(before) } });
  };

  const header = (
    <View className="gap-margin" style={{ paddingBottom: space.inset }}>
      <HistoryAgentTools bills={history} water={water} />
      <TopBar title={t("tabHistory")} />
      <ServiceSwitch />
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
              <Trend bills={recent} view={view} service={service} />
              {view === "consumption" && water ? (
                <View className="flex-row items-center gap-inline">
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.waterBright }} />
                  <T className="text-[13px] text-muted-foreground">{t("water")}</T>
                </View>
              ) : view === "consumption" ? (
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
                if (!(await exportCsv(csv(), water ? "factures-eau" : "factures-elec-gaz"))) toast.show({ message: t("exportFailed") });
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
      <TabEnter>
      <FlatList
        data={history}
        keyExtractor={(b) => b.id}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View className="items-center gap-inset py-pause">
            <T center className="text-muted-foreground">
              {water ? t("noWaterBills") : t("noBills")}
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
            paddingBottom: Platform.OS === "web" ? clearance : space.group + clearance,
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
              {isWaterBill(item) ? (
                <Text className="text-[13px] font-semibold text-water" style={{ fontVariant: ["tabular-nums"] }}>
                  {ltr(formatAmount(item.m3 ?? 0, Number.isInteger(item.m3) ? 0 : 2))} {t("m3")}
                </Text>
              ) : (
              <View className="flex-row gap-item">
                <Text className="text-[13px] font-semibold text-elec" style={{ fontVariant: ["tabular-nums"] }}>
                  {ltr(formatAmount(item.kwh, 0))} {t("kwh")}
                </Text>
                <Text className="text-[13px] font-semibold text-gas" style={{ fontVariant: ["tabular-nums"] }}>
                  {ltr(formatAmount(item.th, 0))} {t("th")}
                </Text>
              </View>
              )}
            </View>
            <Text className="text-[17px] font-extrabold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {ltr(formatAmount(item.amount))} {t("da")}
            </Text>
            <Press label={`${t("delete")} ${item.label}`} onPress={() => remove(item)} className="h-[44px] w-[44px]">
              <SymbolView {...symbolProps("trash")} size={18} tintColor={c.mutedForeground} />
            </Press>
          </View>
        )}
      />
      </TabEnter>
    </View>
  );
}
