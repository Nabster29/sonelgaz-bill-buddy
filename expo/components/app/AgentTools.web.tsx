import { useWebMCP } from "use-webmcp-tool";

import type { SavedBill } from "@/lib/app/store";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";

/** Lets an assistant built into the browser read the bills the Historique screen is showing. */
export function HistoryAgentTools({ bills, water }: { bills: SavedBill[]; water: boolean }) {
  useWebMCP({
    name: "list_history_bills",
    description:
      "List the bills currently shown on the History screen, oldest first: electricity & gas (kWh, Th) or water (m³), with the amount in dinars (DA). Reads only what is on screen.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    // Period labels are typed by the person.
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: () =>
      runWebMCPTool("list_history_bills", () =>
        bills.length === 0
          ? "No bills shown."
          : bills
              .map((b) =>
                water
                  ? `${b.label}: ${b.m3 ?? 0} m³, ${b.amount.toFixed(2)} DA`
                  : `${b.label}: ${b.kwh} kWh, ${b.th} Th, ${b.amount.toFixed(2)} DA`,
              )
              .join("\n"),
      ),
  });
  return null;
}
