import type { AndroidSymbol, SFSymbol } from "expo-symbols";

import type { StringKey } from "./i18n";

export type AppTab = {
  name: string;
  title: StringKey;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
};

// The one list both tab layouts read.
export const tabs: AppTab[] = [
  { name: "index", title: "tabCalc", sf: { default: "bolt", selected: "bolt.fill" }, md: "bolt", web: "bolt" },
  {
    name: "estimation",
    title: "tabEstimate",
    sf: { default: "chart.line.uptrend.xyaxis", selected: "chart.line.uptrend.xyaxis" },
    md: "trending_up",
    web: "trending_up",
  },
  { name: "scan", title: "tabScan", sf: { default: "camera", selected: "camera.fill" }, md: "photo_camera", web: "photo_camera" },
  { name: "appareils", title: "tabAppliances", sf: { default: "lightbulb", selected: "lightbulb.fill" }, md: "lightbulb", web: "lightbulb" },
  { name: "historique", title: "tabHistory", sf: { default: "clock", selected: "clock.fill" }, md: "schedule", web: "schedule" },
  { name: "conseils", title: "tabAdvice", sf: { default: "sparkles", selected: "sparkles" }, md: "auto_awesome", web: "auto_awesome" },
];

export const accent = "#2563eb";
export const accentTint = "#d5e2f7";
