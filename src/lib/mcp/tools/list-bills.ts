import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { supabaseForUser } from "../supabase";

const PAGE = 500;
const MAX = 2000;

export default defineTool({
  name: "list_bills",
  title: "List saved bills",
  description:
    "List the signed-in person's bills synced to their account (electricity & gas, or water). Bills kept only on a phone that never synced are not included.",
  inputSchema: {
    service: z
      .enum(["all", "energy", "water"])
      .default("all")
      .describe("Which bills: energy = electricity & gas (kWh, Th), water = ADE (m³), all = both."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ service }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const supabase = supabaseForUser(ctx);
    const rows: { id: string; label: string; kwh: number; th: number; m3: number | null; amount: number }[] = [];
    for (let from = 0; from < MAX; from += PAGE) {
      const { data, error } = await supabase
        .from("bills")
        .select("id, label, kwh, th, m3, amount")
        .eq("deleted", false)
        .order("id")
        .range(from, from + PAGE - 1);
      if (error) {
        console.error(error);
        return { content: [{ type: "text", text: "The bills could not be read." }], isError: true };
      }
      rows.push(...data);
      if (data.length < PAGE) break;
    }
    const bills = rows
      .filter((row) => service === "all" || (row.m3 !== null) === (service === "water"))
      .map((row) =>
        row.m3 === null
          ? { id: row.id, service: "energy", period: row.label, kwh: row.kwh, th: row.th, amountDa: row.amount }
          : { id: row.id, service: "water", period: row.label, m3: row.m3, amountDa: row.amount },
      );
    return {
      content: [{ type: "text", text: bills.length === 0 ? "No synced bills." : JSON.stringify(bills) }],
      structuredContent: { bills },
    };
  },
});
