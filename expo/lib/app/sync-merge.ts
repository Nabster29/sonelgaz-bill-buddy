// How a phone's bills and profile are merged with the account's. No React Native imports: covered by sync-merge.test.ts.

export type BillRecord = { id: string; label: string; kwh: number; th: number; amount: number; m3?: number; deleted: boolean; updatedAt: number };
export type ProfileRecord = { name: string; clientNo: string; phone: string; email: string; updatedAt: number };
type LocalBill = { id: string; label: string; kwh: number; th: number; amount: number; m3?: number; updatedAt?: number };

/** Per bill, the more recent change wins, a deletion included; on a tie the first list wins. */
export function mergeBills(first: BillRecord[], second: BillRecord[]): BillRecord[] {
  const byId = new Map<string, BillRecord>();
  for (const bill of first) byId.set(bill.id, bill);
  for (const bill of second) {
    const held = byId.get(bill.id);
    if (!held || bill.updatedAt > held.updatedAt) byId.set(bill.id, bill);
  }
  return [...byId.values()];
}

/** The more recently edited profile wins whole; on a tie the first wins. */
export function mergeProfile(first: ProfileRecord, second: ProfileRecord): ProfileRecord {
  return second.updatedAt > first.updatedAt ? second : first;
}

/** The phone's history plus the traces of its deleted bills, as records to merge. */
export function toRecords(history: LocalBill[], removed: Record<string, number>): BillRecord[] {
  const kept = history.map((b): BillRecord => ({
    id: b.id,
    label: b.label,
    kwh: b.kwh,
    th: b.th,
    amount: b.amount,
    // Only a water bill carries its m³.
    ...(typeof b.m3 === "number" ? { m3: b.m3 } : {}),
    deleted: false,
    updatedAt: b.updatedAt ?? 0,
  }));
  const ids = new Set(kept.map((b) => b.id));
  const gone = Object.entries(removed)
    .filter(([id]) => !ids.has(id))
    .map(([id, at]): BillRecord => ({ id, label: "", kwh: 0, th: 0, amount: 0, deleted: true, updatedAt: at }));
  return [...kept, ...gone];
}

/** Back to a history and deletion traces. Bills keep the phone's order; new ones follow, oldest change first. */
export function fromRecords(records: BillRecord[], order: string[]) {
  const rank = new Map(order.map((id, index) => [id, index]));
  const live = records
    .filter((b) => !b.deleted)
    .sort((a, b) => {
      const ra = rank.get(a.id);
      const rb = rank.get(b.id);
      if (ra !== undefined && rb !== undefined) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return a.updatedAt - b.updatedAt || (a.id < b.id ? -1 : 1);
    });
  const history = live.map(({ deleted: _deleted, ...bill }) => bill);
  const removed: Record<string, number> = {};
  for (const b of records) if (b.deleted) removed[b.id] = b.updatedAt;
  return { history, removed };
}
