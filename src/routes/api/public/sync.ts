import { createFileRoute } from "@tanstack/react-router";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { SyncData, SyncDataV1, syncDataV1Down } from "@/lib/api-schemas/sync";

const PAGE = 500;

export const Route = createFileRoute("/api/public/sync")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "syncData",
        summary:
          "Merges the phone's profile and bills into the caller's account, the newer change winning per item, and returns the account's data.",
        input: SyncData,
        output: SyncData,
        handler: async ({ input, userId, supabase }) => {
          const now = Date.now();
          // A phone whose clock runs ahead must not win every later merge.
          const stamp = (iso: string) => new Date(Math.min(Date.parse(iso), now)).toISOString();

          const profileAt = stamp(input.profile.updatedAt);
          const { data: current, error: readError } = await supabase
            .from("profiles")
            .select("updated_at")
            .eq("id", userId)
            .maybeSingle();
          if (readError) throw readError;
          if (!current || Date.parse(profileAt) > Date.parse(current.updated_at)) {
            const { error } = await supabase.from("profiles").upsert({
              id: userId,
              name: input.profile.name,
              client_no: input.profile.clientNo,
              phone: input.profile.phone,
              contact_email: input.profile.email,
              updated_at: profileAt,
            });
            if (error) throw error;
          }

          const readBills = async () => {
            const rows: { id: string; label: string; kwh: number; th: number; amount: number; m3: number | null; deleted: boolean; updated_at: string }[] = [];
            for (let from = 0; ; from += PAGE) {
              const { data, error } = await supabase
                .from("bills")
                .select("id, label, kwh, th, amount, m3, deleted, updated_at")
                .eq("user_id", userId)
                .order("id")
                .range(from, from + PAGE - 1);
              if (error) throw error;
              rows.push(...data);
              if (data.length < PAGE) return rows;
            }
          };

          const held = await readBills();
          const known = new Map(held.map((row) => [row.id, Date.parse(row.updated_at)]));
          // A bill sent without its m³ (a build from before water bills) keeps the m³ the account holds.
          const heldM3 = new Map(held.map((row) => [row.id, row.m3]));
          const newer = input.bills
            .map((bill) => ({ ...bill, updatedAt: stamp(bill.updatedAt) }))
            .filter((bill) => {
              const at = known.get(bill.id);
              return at === undefined || Date.parse(bill.updatedAt) > at;
            });
          if (newer.length > 0) {
            const { error } = await supabase.from("bills").upsert(
              newer.map((bill) => ({
                user_id: userId,
                id: bill.id,
                label: bill.label,
                kwh: bill.kwh,
                th: bill.th,
                amount: bill.amount,
                m3: bill.m3 ?? heldM3.get(bill.id) ?? null,
                deleted: bill.deleted,
                updated_at: bill.updatedAt,
              })),
              { onConflict: "user_id,id" },
            );
            if (error) throw error;
          }

          const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("name, client_no, phone, contact_email, updated_at")
            .eq("id", userId)
            .single();
          if (profileError) throw profileError;

          return {
            profile: {
              name: profile.name,
              clientNo: profile.client_no,
              phone: profile.phone,
              email: profile.contact_email,
              updatedAt: new Date(profile.updated_at).toISOString(),
            },
            bills: (await readBills()).map((row) => ({
              id: row.id,
              label: row.label,
              kwh: row.kwh,
              th: row.th,
              amount: row.amount,
              ...(row.m3 === null ? {} : { m3: row.m3 }),
              deleted: row.deleted,
              updatedAt: new Date(row.updated_at).toISOString(),
            })),
          };
        },
      }).withPrevious({ until: 1, output: SyncDataV1, down: syncDataV1Down }),
    ),
  },
});
