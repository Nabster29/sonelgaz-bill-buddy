import { z } from "zod/v4";

const Stamp = z.iso.datetime({ offset: true });
const Quantity = z.number().min(0).max(100_000_000);

// One saved bill, or the trace of a deleted one (`deleted`), with when the phone last changed it.
export const SyncBill = z.object({
  id: z.string().min(1).max(40),
  label: z.string().max(60),
  kwh: Quantity,
  th: Quantity,
  amount: Quantity,
  // Water consumption in m³: only a water bill carries it.
  m3: Quantity.optional(),
  deleted: z.boolean(),
  updatedAt: Stamp,
});

export const SyncProfile = z.object({
  name: z.string().max(120),
  clientNo: z.string().max(40),
  phone: z.string().max(40),
  email: z.string().max(200),
  updatedAt: Stamp,
});

// The phone sends what it holds and gets back the account's merged data, the newer change winning per item.
export const SyncData = z.object({
  profile: SyncProfile,
  bills: z.array(SyncBill).max(1000),
});
