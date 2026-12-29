import { expect, test } from "bun:test";

import { computeBill, computeWaterBill } from "./billing";
import { averages, energyCosts, peaks, projections, tierAlerts, trends, type InsightBill } from "./insights";

const energy = (label: string, kwh: number, th: number, amount: number): InsightBill => ({ label, kwh, th, amount });
const water = (label: string, m3: number, amount: number): InsightBill => ({ label, kwh: 0, th: 0, m3, amount });

const bills: InsightBill[] = [
  energy("T1 2024", 500, 6000, 5300),
  energy("T3 2024", 700, 900, 4300),
  energy("T1 2025", 400, 5000, 4500),
  energy("T3 2025", 770, 990, 4700),
  water("T1 2024", 20, 585),
  water("T2 2024", 30, 800),
  water("T1 2025", 30, 800),
  water("T2 2025", 36, 1038),
];

test("averages are per service, water counted on its own bills", () => {
  const byService = Object.fromEntries(averages(bills).map((a) => [a.service, a]));
  expect(byService["elec"].use).toBe(592.5);
  expect(byService["gas"].use).toBe(3222.5);
  expect(byService["water"].use).toBe(29);
  expect(byService["water"].cost).toBeCloseTo(805.75, 6);
  expect(byService["elec"].count).toBe(4);
});

test("the electricity cost is its tiers with their VAT", () => {
  // 125 x 1,7787 x 1,09 + 125 x 4,1789 x 1,09 + 50 x 4,8120 x 1,19
  expect(energyCosts(300, 0).elec).toBeCloseTo(242.347875 + 569.375125 + 286.314, 4);
  expect(energyCosts(300, 0).gas).toBe(0);
});

test("the trend compares the latest year with the one before, in percent", () => {
  const byService = Object.fromEntries(trends(bills).map((t) => [t.service, t]));
  expect(byService["elec"].year).toBe(2025);
  expect(byService["elec"].percent).toBeCloseTo((1170 / 1200 - 1) * 100, 6); // -2,5 %
  expect(byService["water"].percent).toBeCloseTo((66 / 50 - 1) * 100, 6); // +32 %
  expect(trends([water("T1 2025", 20, 500)])).toEqual([]);
});

test("the peak is the dearest bill, driven by the service furthest above its average", () => {
  const [top, wet] = peaks(bills);
  expect(top.label).toBe("T1 2024");
  expect(top.driver).toBe("gas");
  expect(top.season).toBe("winter");
  expect(top.percentAbove).toBeCloseTo((6000 / 3222.5 - 1) * 100, 6);
  expect(wet.label).toBe("T2 2025");
  expect(wet.dearM3).toBe(11);
});

test("a service that passes its dear tier on half its bills or more gets an alert with the saving", () => {
  const alerts = Object.fromEntries(tierAlerts(bills).map((a) => [a.service, a]));
  expect(alerts["elec"].times).toBe(4);
  expect(alerts["gas"].times).toBe(2);
  expect(alerts["water"].times).toBe(3);
  const at = (m3: number) => computeWaterBill({ m3, cash: false }).total;
  expect(alerts["water"].saving).toBeCloseTo((2 * (at(30) - at(25)) + at(36) - at(25)) / 3, 6);
  expect(tierAlerts([water("T1 2025", 30, 800), water("T2 2025", 20, 500), water("T3 2025", 20, 500)])).toEqual([]);
});

test("the next bill takes the same quarter of earlier years", () => {
  const [next, wet] = projections(bills);
  expect(next.label).toBe("T4 2025");
  expect(next.basis).toBe("average");
  expect(wet.label).toBe("T3 2025");
  const more = projections([...bills, energy("T4 2025", 500, 400, 3000)]);
  expect(more[0].label).toBe("T1 2026");
  expect(more[0].basis).toBe("season");
  expect(more[0].kwh).toBe(450);
  expect(more[0].amount).toBeCloseTo(computeBill({ kwh: 450, th: 5500, fixedDuty: 200, housingTax: 200, cash: true }).total, 6);
});

test("only a service whose every bill passes the limit is flagged always, the others keep the saving advice", () => {
  const all = tierAlerts([water("T1 2025", 30, 800), water("T2 2025", 26, 700)]);
  expect(all[0].always).toBe(true);
  const some = tierAlerts([water("T1 2025", 30, 800), water("T2 2025", 26, 700), water("T3 2025", 20, 500)]);
  expect(some[0].always).toBe(false);
  expect(some[0].saving).toBeGreaterThan(0);
});
