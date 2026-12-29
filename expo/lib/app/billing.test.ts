import { expect, test } from "bun:test";

import { applianceCost, applianceTier, indexWentBack, computeBill, kwhFromIndex, projectConsumption, splitTiers, thFromIndex, tierWarning, ELEC_TIERS, GAS_TIERS } from "./billing";

const current = { fixedDuty: 200, housingTax: 200, cash: true };

test("electricity is split over the three cumulative tiers", () => {
  expect(splitTiers(513, ELEC_TIERS)).toEqual([125, 125, 263]);
  expect(splitTiers(100, ELEC_TIERS)).toEqual([100, 0, 0]);
});

test("gas is split at 1125 and 2500 Th", () => {
  expect(splitTiers(6138, GAS_TIERS)).toEqual([1125, 1375, 3638]);
});

test("index readings convert to kWh and Th", () => {
  expect(kwhFromIndex(1000, 1513)).toBe(513);
  expect(thFromIndex(100, 145)).toBe(405);
});

test("513 kWh and 405 Th match the printed bill of 3000,93 DA", () => {
  const bill = computeBill({ kwh: 513, th: 405, ...current });
  expect(bill.ht).toBeCloseTo(2242.537, 2);
  expect(bill.vat9).toBeCloseTo(87.928, 2);
  expect(bill.vat19).toBeCloseTo(240.456, 2);
  expect(bill.net).toBeCloseTo(2970.92, 1);
  expect(bill.stamp).toBe(30);
  expect(Math.abs(bill.total - 3000.93)).toBeLessThan(0.03);
});

test("540 kWh and 6138 Th match the printed bill of 5541,41 DA", () => {
  const bill = computeBill({ kwh: 540, th: 6138, ...current });
  expect(bill.stamp).toBe(56 - 1);
  expect(Math.abs(bill.total - 5541.41)).toBeLessThan(0.03);
});

test("no stamp without cash payment, and the old fees are 100 and 150", () => {
  const bill = computeBill({ kwh: 0, th: 0, fixedDuty: 100, housingTax: 150, cash: false });
  expect(bill.stamp).toBe(0);
  expect(bill.total).toBeCloseTo(164.16 * 1.09 + 250, 6);
});

test("consumption is projected pro rata of the days", () => {
  expect(projectConsumption(200, 60, 90)).toBeCloseTo(300, 6);
});

test("warns when close to a dearer tier", () => {
  expect(tierWarning(50, ELEC_TIERS).kind).toBe("none");
  expect(tierWarning(110, ELEC_TIERS)).toEqual({ kind: "near", nextTier: 1, remaining: 15 });
  expect(tierWarning(300, ELEC_TIERS).kind).toBe("top");
});

test("a 1000 W appliance costs one kWh per hour at the tier price with VAT", () => {
  const cost = applianceCost(1000, 2, 2);
  expect(cost.hour.kwh).toBe(1);
  expect(cost.hour.cost).toBeCloseTo(4.812 * 1.19, 6);
  expect(cost.month.kwh).toBe(60);
});

test("a new index below the old one is an error, not a consumption of zero", () => {
  expect(indexWentBack(12990, 12450)).toBe(true);
  expect(indexWentBack(12450, 12990)).toBe(false);
  expect(indexWentBack(12450, 12450)).toBe(false);
});

test("an appliance's tier follows its own monthly energy", () => {
  expect(applianceTier(10, 6)).toBe(0); // 1,8 kWh a month
  expect(applianceTier(100, 24)).toBe(1); // 72 kWh a month
  expect(applianceTier(1500, 6)).toBe(2); // 270 kWh a month
});

import { computeWaterBill, m3FromIndex } from "./billing";

test("water index readings convert to m3", () => {
  expect(m3FromIndex(1250, 1290)).toBe(40);
  expect(m3FromIndex(1290, 1250)).toBe(0);
});

test("20 m3 of water stay in tier 1", () => {
  const bill = computeWaterBill({ m3: 20, cash: false });
  expect(bill.parts).toEqual([20, 0]);
  expect(bill.water).toBeCloseTo(126, 6); // 20 x 6,30
  expect(bill.sanitation).toBeCloseTo(47, 6); // 20 x 2,35
  expect(bill.vat).toBeCloseTo((126 + 47 + 240 + 60) * 0.09, 6);
  expect(bill.management).toBe(60); // 3 DA per m3
  expect(bill.quality).toBeCloseTo(5.04, 6); // 4 % of 126
  expect(bill.saving).toBeCloseTo(5.04, 6);
  expect(bill.stamp).toBe(0);
  expect(bill.total).toBeCloseTo(473 + 42.57 + 60 + 10.08, 6);
});

test("40 m3 of water: 25 m3 in tier 1 and 15 m3 in tier 2, with the stamp when paid in cash", () => {
  const bill = computeWaterBill({ m3: 40, cash: true });
  expect(bill.parts).toEqual([25, 15]);
  expect(bill.water).toBeCloseTo(25 * 6.3 + 15 * 20.48, 6); // 464,70
  expect(bill.sanitation).toBeCloseTo(25 * 2.35 + 15 * 7.64, 6); // 173,35
  expect(bill.vat).toBeCloseTo(84.4245, 4);
  expect(bill.management).toBe(120);
  expect(bill.quality).toBeCloseTo(18.588, 4);
  expect(bill.saving).toBeCloseTo(18.588, 4);
  expect(bill.net).toBeCloseTo(1179.6505, 4);
  expect(bill.stamp).toBe(12);
  expect(bill.total).toBeCloseTo(1191.6505, 4);
});
