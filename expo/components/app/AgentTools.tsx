import type { SavedBill } from "@/lib/app/store";

/** Browser-only (see AgentTools.web.tsx): on a phone there is no in-browser assistant to serve. */
export function HistoryAgentTools(_props: { bills: SavedBill[]; water: boolean }) {
  return null;
}
