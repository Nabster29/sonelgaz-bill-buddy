import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";

// The owner's fixed water rules: the same maths the phone app uses, never a copy.
import { WATER_TIERS, computeWaterBill } from "../../../../expo/lib/app/billing";

const round = (value: number) => Math.round(value * 100) / 100;

export default defineTool({
  name: "calculate_water_bill",
  title: "Calculate a water bill",
  description:
    "Estimate a quarterly ADE water bill in Algerian dinars (DA) from the consumption in m³, with the amount per tier, subscriptions, taxes and total. An independent estimate.",
  inputSchema: {
    m3: z.number().min(0).max(100_000).describe("Water used over the quarter, in cubic metres (m³)."),
    cash: z.boolean().default(false).describe("Paid in cash: adds the stamp duty."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ m3, cash }) => {
    const bill = computeWaterBill({ m3, cash });
    const result = {
      tiers: bill.parts.flatMap((quantity, i) =>
        quantity > 0
          ? [
              {
                tier: i + 1,
                m3: quantity,
                waterPricePerM3Da: WATER_TIERS[i]?.water ?? 0,
                sanitationPricePerM3Da: WATER_TIERS[i]?.sanitation ?? 0,
                waterDa: round(bill.waterAmounts[i] ?? 0),
                sanitationDa: round(bill.sanitationAmounts[i] ?? 0),
              },
            ]
          : [],
      ),
      waterSubscriptionDa: bill.waterSubscription,
      sanitationSubscriptionDa: bill.sanitationSubscription,
      vatDa: round(bill.vat),
      managementDa: round(bill.management),
      qualityDa: round(bill.quality),
      savingDa: round(bill.saving),
      stampDa: bill.stamp,
      totalDa: round(bill.total),
    };
    return {
      content: [{ type: "text", text: `Total: ${result.totalDa.toFixed(2)} DA. ${JSON.stringify(result)}` }],
      structuredContent: result,
    };
  },
});
