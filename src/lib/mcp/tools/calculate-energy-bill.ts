import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";

// The owner's fixed tariff rules: the same maths the phone app uses, never a copy.
import { ELEC_TIERS, FIXED_DUTY, GAS_TIERS, HOUSING_TAX, computeBill } from "../../../../expo/lib/app/billing";

const round = (value: number) => Math.round(value * 100) / 100;

export default defineTool({
  name: "calculate_energy_bill",
  title: "Calculate an electricity & gas bill",
  description:
    "Estimate a quarterly Sonelgaz electricity and gas bill in Algerian dinars (DA) from the consumption, with the amount per tier, taxes and total. An independent estimate, not affiliated with Sonelgaz.",
  inputSchema: {
    kwh: z.number().min(0).max(1_000_000).describe("Electricity used over the quarter, in kWh."),
    th: z.number().min(0).max(10_000_000).describe("Gas used over the quarter, in thermies (Th). 0 without gas."),
    cash: z.boolean().default(false).describe("Paid in cash: adds the stamp duty."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ kwh, th, cash }) => {
    const bill = computeBill({ kwh, th, fixedDuty: FIXED_DUTY.current, housingTax: HOUSING_TAX.current, cash });
    const tiers = (parts: number[], amounts: number[], prices: readonly { price: number }[], unit: string) =>
      parts.flatMap((quantity, i) =>
        quantity > 0 ? [{ tier: i + 1, quantity, unit, pricePerUnitDa: prices[i]?.price ?? 0, amountDa: round(amounts[i] ?? 0) }] : [],
      );
    const result = {
      electricityTiers: tiers(bill.elecParts, bill.elecHT, ELEC_TIERS, "kWh"),
      gasTiers: tiers(bill.gasParts, bill.gasHT, GAS_TIERS, "Th"),
      subscriptionDa: round(bill.subscription),
      beforeTaxDa: round(bill.ht),
      vat9Da: round(bill.vat9),
      vat19Da: round(bill.vat19),
      fixedDutyDa: bill.fixedDuty,
      housingTaxDa: bill.housingTax,
      stampDa: bill.stamp,
      totalDa: round(bill.total),
    };
    return {
      content: [{ type: "text", text: `Total: ${result.totalDa.toFixed(2)} DA. ${JSON.stringify(result)}` }],
      structuredContent: result,
    };
  },
});
