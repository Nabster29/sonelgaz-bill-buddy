import { auth, defineMcp } from "@lovable.dev/mcp-js";

import calculateEnergyBill from "./tools/calculate-energy-bill";
import calculateWaterBill from "./tools/calculate-water-bill";
import listBills from "./tools/list-bills";

// Vite inlines the stable ref; the published SUPABASE_URL may be a proxy, which issuer matching rejects.
const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "sonelgaz-bill-buddy",
  title: "Sonelgaz Bill Buddy",
  version: "0.1.0",
  instructions:
    "Tools for Facture DZ — Élec & Gaz, an independent Algerian bill estimator (not affiliated with Sonelgaz or ADE). Read the signed-in person's synced bills, and estimate electricity, gas and water bills in dinars (DA) with the app's tariff rules. Read-only: nothing is saved or changed.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listBills, calculateEnergyBill, calculateWaterBill],
});
