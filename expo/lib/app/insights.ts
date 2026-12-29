// Advice drawn from the saved bills alone: averages, trend, peak, dear-tier alerts and the next bill.
// Everything is computed on the phone with the owner's tariff rules from billing.ts. No React Native imports: covered by insights.test.ts.

import { computeBill, computeWaterBill, ELEC_TIERS, FIXED_DUTY, GAS_TIERS, HOUSING_TAX, WATER_TIERS } from "./billing";
import { periodRank } from "./history-order";

export type InsightBill = { label: string; kwh: number; th: number; amount: number; m3?: number | null };
export type ServiceKey = "elec" | "gas" | "water";

/** Above these, a service is billed in its dear tier: the limits the owner named. */
export const DEAR_LIMIT: Record<ServiceKey, number> = { elec: ELEC_TIERS[1].upTo, gas: GAS_TIERS[1].upTo, water: WATER_TIERS[0].upTo };

const isWater = (b: InsightBill) => typeof b.m3 === "number";
const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const usage = (service: ServiceKey) => (b: InsightBill) => (service === "elec" ? b.kwh : service === "gas" ? b.th : (b.m3 ?? 0));

/** The bills a service appears on: electricity and gas share one bill, water has its own. */
export function billsOf(bills: readonly InsightBill[], service: ServiceKey): InsightBill[] {
  return bills.filter((b) => isWater(b) === (service === "water"));
}

/** The year and quarter (1 to 4) a bill's period names, when it can be read. */
export function quarterOf(label: string): { year: number; quarter: number } | null {
  const rank = periodRank(label);
  return Number.isFinite(rank) ? { year: Math.floor(rank / 4), quarter: (rank % 4) + 1 } : null;
}

/** What electricity and gas each cost on a bill: their tiers with VAT, without the subscription, duties or stamp. */
export function energyCosts(kwh: number, th: number): { elec: number; gas: number } {
  const bill = computeBill({ kwh, th, fixedDuty: 0, housingTax: 0, cash: false });
  return {
    elec: bill.elecHT.reduce((total, ht, i) => total + ht * (1 + ELEC_TIERS[i].vat), 0),
    gas: bill.gasHT.reduce((total, ht, i) => total + ht * (1 + GAS_TIERS[i].vat), 0),
  };
}

export type Average = { service: ServiceKey; count: number; use: number; cost: number };

/** 1. Average consumption and cost per bill for each service that has bills. Water's cost is its whole bill. */
export function averages(bills: readonly InsightBill[]): Average[] {
  return (["elec", "gas", "water"] as const).flatMap((service) => {
    const own = billsOf(bills, service);
    if (own.length === 0) return [];
    const cost = service === "water" ? mean(own.map((b) => b.amount)) : mean(own.map((b) => energyCosts(b.kwh, b.th)[service]));
    return [{ service, count: own.length, use: mean(own.map(usage(service))), cost }];
  });
}

export type Trend = { service: ServiceKey; year: number; previous: number; percent: number };

/**
 * 2. Consumption of the latest year against the year before, in percent.
 * Quarters present in both years are compared when there are any, so a missing quarter does not skew it.
 */
export function trends(bills: readonly InsightBill[]): Trend[] {
  return (["elec", "gas", "water"] as const).flatMap((service) => {
    const dated = billsOf(bills, service).flatMap((b) => {
      const q = quarterOf(b.label);
      return q ? [{ ...q, value: usage(service)(b) }] : [];
    });
    if (dated.length === 0) return [];
    const year = Math.max(...dated.map((d) => d.year));
    const now = dated.filter((d) => d.year === year);
    const before = dated.filter((d) => d.year === year - 1);
    if (before.length === 0) return [];
    const shared = new Set(now.map((d) => d.quarter).filter((q) => before.some((d) => d.quarter === q)));
    const keep = (list: typeof dated) => (shared.size ? list.filter((d) => shared.has(d.quarter)) : list);
    const was = mean(keep(before).map((d) => d.value));
    if (was <= 0) return [];
    return [{ service, year, previous: year - 1, percent: (mean(keep(now).map((d) => d.value)) / was - 1) * 100 }];
  });
}

export type Peak = {
  kind: "energy" | "water";
  label: string;
  amount: number;
  /** The service that stands furthest above its own average on that bill, with its consumption there. */
  driver: ServiceKey;
  use: number;
  percentAbove: number;
  season: "winter" | "summer" | null;
  /** Water only: the m³ billed in the dearer tier 2. */
  dearM3: number;
};

/** 3. The dearest bill of each kind, and what drove it. */
export function peaks(bills: readonly InsightBill[]): Peak[] {
  const result: Peak[] = [];
  for (const kind of ["energy", "water"] as const) {
    const own = billsOf(bills, kind === "water" ? "water" : "elec");
    if (own.length === 0) continue;
    const top = own.reduce((a, b) => (b.amount > a.amount ? b : a));
    const ratio = (service: ServiceKey) => {
      const avg = mean(own.map(usage(service)));
      return avg > 0 ? usage(service)(top) / avg : 0;
    };
    const driver: ServiceKey = kind === "water" ? "water" : ratio("gas") > ratio("elec") ? "gas" : "elec";
    const quarter = quarterOf(top.label)?.quarter;
    result.push({
      kind,
      label: top.label,
      amount: top.amount,
      driver,
      use: usage(driver)(top),
      percentAbove: (ratio(driver) - 1) * 100,
      // Heating in the cold quarters, air conditioning in the hot one.
      season: kind === "water" ? null : quarter === 1 || quarter === 4 ? "winter" : quarter === 3 ? "summer" : null,
      dearM3: kind === "water" ? Math.max(0, (top.m3 ?? 0) - DEAR_LIMIT.water) : 0,
    });
  }
  return result;
}

/** `always`: every bill is over the limit, so "stay under it" is unrealistic and the screen gives a realistic message instead of the saving. */
export type TierAlert = { service: ServiceKey; times: number; count: number; limit: number; saving: number; always: boolean };

/** What staying at the limit would have saved on one bill, by the owner's rules, stamp left out. */
function savingAtLimit(service: ServiceKey, b: InsightBill): number {
  if (service === "water") return computeWaterBill({ m3: b.m3 ?? 0, cash: false }).total - computeWaterBill({ m3: DEAR_LIMIT.water, cash: false }).total;
  const fixed = { fixedDuty: FIXED_DUTY.current, housingTax: HOUSING_TAX.current, cash: false };
  const capped = service === "elec" ? { kwh: DEAR_LIMIT.elec, th: b.th } : { kwh: b.kwh, th: DEAR_LIMIT.gas };
  return computeBill({ kwh: b.kwh, th: b.th, ...fixed }).total - computeBill({ ...capped, ...fixed }).total;
}

/** 4. Services that often pass into their dear tier: at least two bills and half of them. The saving is the average over those bills. */
export function tierAlerts(bills: readonly InsightBill[]): TierAlert[] {
  return (["elec", "gas", "water"] as const).flatMap((service) => {
    const own = billsOf(bills, service);
    const over = own.filter((b) => usage(service)(b) > DEAR_LIMIT[service]);
    if (over.length < 2 || over.length * 2 < own.length) return [];
    return [{ service, times: over.length, count: own.length, limit: DEAR_LIMIT[service], always: over.length === own.length, saving: mean(over.map((b) => savingAtLimit(service, b))) }];
  });
}

export type Projection = {
  kind: "energy" | "water";
  label: string;
  quarter: number;
  /** "season": from the same quarter of earlier years. "average": no such quarter yet, from all bills. */
  basis: "season" | "average";
  kwh: number;
  th: number;
  m3: number;
  amount: number;
};

/** 5. The bill after the latest one: the same quarter's past consumption, priced by the owner's rules, paid in cash. */
export function projections(bills: readonly InsightBill[]): Projection[] {
  const result: Projection[] = [];
  for (const kind of ["energy", "water"] as const) {
    const own = billsOf(bills, kind === "water" ? "water" : "elec");
    const ranks = own.map((b) => periodRank(b.label)).filter(Number.isFinite);
    if (ranks.length === 0) continue;
    const next = Math.max(...ranks) + 1;
    const quarter = (next % 4) + 1;
    const same = own.filter((b) => quarterOf(b.label)?.quarter === quarter);
    const from = same.length ? same : own;
    const kwh = mean(from.map((b) => b.kwh));
    const th = mean(from.map((b) => b.th));
    const m3 = mean(from.map((b) => b.m3 ?? 0));
    const amount =
      kind === "water"
        ? computeWaterBill({ m3, cash: true }).total
        : computeBill({ kwh, th, fixedDuty: FIXED_DUTY.current, housingTax: HOUSING_TAX.current, cash: true }).total;
    result.push({ kind, label: `T${quarter} ${Math.floor(next / 4)}`, quarter, basis: same.length ? "season" : "average", kwh, th, m3, amount });
  }
  return result;
}

/** The history as plain lines, oldest first, for the person's own AI. */
export function historyLines(bills: readonly InsightBill[]): string {
  const line = (b: InsightBill) => (isWater(b) ? `${b.label}: water ${b.m3} m3, ${b.amount} DA` : `${b.label}: electricity ${b.kwh} kWh, gas ${b.th} Th, ${b.amount} DA`);
  return [...bills].sort((a, b) => periodRank(a.label) - periodRank(b.label) || 0).map(line).join("\n");
}
