// Sonelgaz tariff rules. These figures come from the app owner and must not be changed.

export type Tier = { upTo: number; price: number; vat: number };
/** Where a tier ends; all that splitting a consumption over tiers needs. */
export type Step = { upTo: number };

/** Electricity, in kWh per quarter. */
export const ELEC_TIERS: readonly Tier[] = [
  { upTo: 125, price: 1.7787, vat: 0.09 },
  { upTo: 250, price: 4.1789, vat: 0.09 },
  { upTo: Infinity, price: 4.812, vat: 0.19 },
];

/** Gas, in thermies per quarter. */
export const GAS_TIERS: readonly Tier[] = [
  { upTo: 1125, price: 0.1682, vat: 0.09 },
  { upTo: 2500, price: 0.3245, vat: 0.09 },
  { upTo: Infinity, price: 0.4025, vat: 0.19 },
];

export const SUBSCRIPTION = 164.16;
export const FIXED_DUTY = { old: 100, current: 200 } as const;
export const HOUSING_TAX = { old: 150, current: 200 } as const;
export const DEFAULT_COEFFICIENT = 1;
export const DEFAULT_PCS = 9;

const positive = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** How much of `quantity` falls in each tier. */
export function splitTiers(quantity: number, tiers: readonly Step[]): number[] {
  const q = positive(quantity);
  let from = 0;
  return tiers.map((tier) => {
    const part = Math.max(0, Math.min(q, tier.upTo) - from);
    from = tier.upTo;
    return part;
  });
}

/** 0, 1 or 2: the tier the next unit would be billed in. */
export function tierIndex(quantity: number, tiers: readonly Step[]): number {
  const q = positive(quantity);
  const i = tiers.findIndex((tier) => q < tier.upTo);
  return i < 0 ? tiers.length - 1 : i;
}

export function kwhFromIndex(oldIndex: number, newIndex: number, coefficient = DEFAULT_COEFFICIENT): number {
  return positive((newIndex - oldIndex) * coefficient);
}

export function thFromIndex(oldIndexM3: number, newIndexM3: number, pcs = DEFAULT_PCS): number {
  return positive((newIndexM3 - oldIndexM3) * pcs);
}

/** True when a meter reading went backwards: the new index is below the old one. */
export function indexWentBack(oldIndex: number, newIndex: number): boolean {
  return Number.isFinite(oldIndex) && Number.isFinite(newIndex) && newIndex < oldIndex;
}

export type BillInput = {
  kwh: number;
  th: number;
  fixedDuty: number;
  housingTax: number;
  cash: boolean;
};

export type Bill = {
  elecParts: number[];
  gasParts: number[];
  elecHT: number[];
  gasHT: number[];
  htElec: number;
  htGas: number;
  subscription: number;
  ht: number;
  vat9: number;
  vat19: number;
  fixedDuty: number;
  housingTax: number;
  net: number;
  stamp: number;
  total: number;
};

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** The item at a position known to exist: same value as list[i], typed for the stricter backend check. */
const at = <T>(list: readonly T[], i: number): T => list[i] as T;

export function computeBill({ kwh, th, fixedDuty, housingTax, cash }: BillInput): Bill {
  const elecParts = splitTiers(kwh, ELEC_TIERS);
  const gasParts = splitTiers(th, GAS_TIERS);
  const elecHT = elecParts.map((q, i) => q * at(ELEC_TIERS, i).price);
  const gasHT = gasParts.map((q, i) => q * at(GAS_TIERS, i).price);
  const htElec = sum(elecHT);
  const htGas = sum(gasHT);
  const ht = htElec + htGas + SUBSCRIPTION;
  const vat9 = (at(elecHT, 0) + at(elecHT, 1) + at(gasHT, 0) + at(gasHT, 1) + SUBSCRIPTION) * 0.09;
  const vat19 = (at(elecHT, 2) + at(gasHT, 2)) * 0.19;
  const net = ht + vat9 + vat19 + fixedDuty + housingTax;
  const stamp = cash ? Math.ceil(net / 100) : 0;
  return {
    elecParts,
    gasParts,
    elecHT,
    gasHT,
    htElec,
    htGas,
    subscription: SUBSCRIPTION,
    ht,
    vat9,
    vat19,
    fixedDuty,
    housingTax,
    net,
    stamp,
    total: net + stamp,
  };
}

// Water (ADE) rules. These figures come from the app owner and must not be changed.

export type WaterTier = { upTo: number; water: number; sanitation: number };

/**
 * Water, in m³ per bill: tier 1 up to 25 m³, tier 2 from 26 m³.
 * The owner's tier 2 ends at 55 m³ and no dearer tier was given: above it the tier 2 price still applies.
 */
export const WATER_TIERS: readonly WaterTier[] = [
  { upTo: 25, water: 6.3, sanitation: 2.35 },
  { upTo: Infinity, water: 20.48, sanitation: 7.64 },
];
/** Where the owner's tier 2 ends. */
export const WATER_TIER2_END = 55;
export const WATER_SUBSCRIPTION = 240;
export const SANITATION_SUBSCRIPTION = 60;
export const WATER_VAT = 0.09;
export const WATER_MANAGEMENT_PER_M3 = 3;
export const WATER_QUALITY_RATE = 0.04;
export const WATER_SAVING_RATE = 0.04;

export function m3FromIndex(oldIndex: number, newIndex: number): number {
  return positive(newIndex - oldIndex);
}

export type WaterBill = {
  parts: number[];
  waterAmounts: number[];
  sanitationAmounts: number[];
  water: number;
  sanitation: number;
  waterSubscription: number;
  sanitationSubscription: number;
  vat: number;
  management: number;
  quality: number;
  saving: number;
  net: number;
  stamp: number;
  total: number;
};

export function computeWaterBill({ m3, cash }: { m3: number; cash: boolean }): WaterBill {
  const parts = splitTiers(m3, WATER_TIERS);
  const waterAmounts = parts.map((q, i) => q * at(WATER_TIERS, i).water);
  const sanitationAmounts = parts.map((q, i) => q * at(WATER_TIERS, i).sanitation);
  const water = sum(waterAmounts);
  const sanitation = sum(sanitationAmounts);
  const vat = (water + sanitation + WATER_SUBSCRIPTION + SANITATION_SUBSCRIPTION) * WATER_VAT;
  const management = positive(m3) * WATER_MANAGEMENT_PER_M3;
  const quality = water * WATER_QUALITY_RATE;
  const saving = water * WATER_SAVING_RATE;
  const net = water + sanitation + WATER_SUBSCRIPTION + SANITATION_SUBSCRIPTION + vat + management + quality + saving;
  // Cash only: one dinar per started hundred dinars, as on the electricity bill.
  const stamp = cash ? Math.ceil(net / 100) : 0;
  return {
    parts,
    waterAmounts,
    sanitationAmounts,
    water,
    sanitation,
    waterSubscription: WATER_SUBSCRIPTION,
    sanitationSubscription: SANITATION_SUBSCRIPTION,
    vat,
    management,
    quality,
    saving,
    net,
    stamp,
    total: net + stamp,
  };
}

const DAY = 86_400_000;

export function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / DAY);
}

/** Consumption so far, stretched over the whole period at the same daily rate. */
export function projectConsumption(consumed: number, daysElapsed: number, daysTotal: number): number {
  if (daysElapsed <= 0 || daysTotal <= 0) return positive(consumed);
  return positive(consumed) * (daysTotal / daysElapsed);
}

export type TierWarning = { kind: "none" } | { kind: "near"; nextTier: number; remaining: number } | { kind: "top" };

/** Warns when the projection is within 20% of the next, dearer tier, or already in the dearest one. */
export function tierWarning(quantity: number, tiers: readonly Step[]): TierWarning {
  const i = tierIndex(quantity, tiers);
  if (i === tiers.length - 1) return { kind: "top" };
  const limit = at(tiers, i).upTo;
  if (quantity >= limit * 0.8) return { kind: "near", nextTier: i + 1, remaining: limit - quantity };
  return { kind: "none" };
}

export type ApplianceCost = { kwh: number; cost: number };

/** Energy and cost, tax included, of an appliance at the price of one electricity tier. */
export function applianceCost(watts: number, hoursPerDay: number, tier: number) {
  const { price, vat } = at(ELEC_TIERS, tier);
  const perKwh = price * (1 + vat);
  const hourKwh = positive(watts) / 1000;
  const dayKwh = hourKwh * Math.min(24, positive(hoursPerDay));
  const make = (kwh: number): ApplianceCost => ({ kwh, cost: kwh * perKwh });
  return { hour: make(hourKwh), day: make(dayKwh), month: make(dayKwh * 30) };
}

/**
 * 0, 1 or 2: the electricity tier an appliance reaches on its own.
 * Tiers are counted per quarter, so its monthly energy is taken over three months.
 */
export function applianceTier(watts: number, hoursPerDay: number): number {
  const monthKwh = (positive(watts) / 1000) * Math.min(24, positive(hoursPerDay)) * 30;
  return tierIndex(monthKwh * 3, ELEC_TIERS);
}

/** "3 000,93": two decimals, a comma, thousands in groups of three. */
export function formatAmount(value: number, decimals = 2): string {
  const fixed = (Number.isFinite(value) ? value : 0).toFixed(decimals);
  const [whole = "", fraction] = fixed.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
  return fraction ? `${grouped},${fraction}` : grouped;
}

/** Reads what people type: spaces, a comma or a dot. */
export function parseNumber(text: string): number {
  const value = Number(text.replace(/[\s\u202f\u00a0]/g, "").replace(",", "."));
  return Number.isFinite(value) ? value : 0;
}

/** Keeps a figure's digits in order inside right-to-left text, where the thousands space would otherwise flip them. */
export function ltr(text: string): string {
  return `\u2066${text}\u2069`;
}
