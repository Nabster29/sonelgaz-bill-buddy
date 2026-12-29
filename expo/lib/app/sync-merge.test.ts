import { expect, test } from "bun:test";

import { fromRecords, mergeBills, mergeProfile, toRecords, type BillRecord } from "./sync-merge";

const bill = (id: string, updatedAt: number, extra: Partial<BillRecord> = {}): BillRecord => ({
  id, label: "T1 2026", kwh: 100, th: 50, amount: 1000, deleted: false, updatedAt, ...extra,
});

test("bills from both phones end up on each phone", () => {
  const merged = mergeBills([bill("a", 1)], [bill("b", 2)]);
  expect(merged.map((b) => b.id).sort()).toEqual(["a", "b"]);
});

test("a bill deleted on one phone disappears from the other", () => {
  const merged = mergeBills([bill("a", 1)], [bill("a", 5, { deleted: true })]);
  expect(fromRecords(merged, ["a"]).history).toEqual([]);
  expect(fromRecords(merged, ["a"]).removed).toEqual({ a: 5 });
});

test("a bill restored after its deletion comes back", () => {
  const merged = mergeBills([bill("a", 9)], [bill("a", 5, { deleted: true })]);
  expect(fromRecords(merged, []).history.map((b) => b.id)).toEqual(["a"]);
});

test("the more recently edited profile wins, and an untouched one never overwrites", () => {
  const typed = { name: "Nadia", clientNo: "12", phone: "", email: "", updatedAt: 10 };
  const blank = { name: "", clientNo: "", phone: "", email: "", updatedAt: 0 };
  expect(mergeProfile(blank, typed)).toBe(typed);
  expect(mergeProfile(typed, blank)).toBe(typed);
  expect(mergeProfile(typed, { ...typed, name: "Nadia B.", updatedAt: 11 }).name).toBe("Nadia B.");
});

test("the phone's order is kept and bills from elsewhere follow", () => {
  const local = toRecords([{ id: "s2", label: "", kwh: 0, th: 0, amount: 0 }, { id: "s1", label: "", kwh: 0, th: 0, amount: 0 }], { x: 3 });
  expect(local.find((b) => b.id === "x")?.deleted).toBe(true);
  const merged = mergeBills(local, [bill("n2", 8), bill("n1", 7)]);
  expect(fromRecords(merged, ["s2", "s1"]).history.map((b) => b.id)).toEqual(["s2", "s1", "n1", "n2"]);
});

test("a water bill keeps its m3 through a sync, and an electricity and gas bill gets none", () => {
  const records = toRecords(
    [
      { id: "w", label: "T1 2026", kwh: 0, th: 0, m3: 40, amount: 1191.65, updatedAt: 3 },
      { id: "e", label: "T1 2026", kwh: 540, th: 6138, amount: 5541.41, updatedAt: 3 },
    ],
    {},
  );
  const { history } = fromRecords(mergeBills(records, []), ["w", "e"]);
  expect(history[0].m3).toBe(40);
  expect("m3" in history[1]).toBe(false);
});
