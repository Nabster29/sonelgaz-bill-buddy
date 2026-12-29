/** Where a bill's period sits in time: "T4 2023" is the fourth quarter of 2023. Unreadable periods come last. */
export function periodRank(label: string): number {
  const year = /(?:19|20)\d{2}/.exec(label);
  if (!year) return Infinity;
  const quarter = /[TtQq]\s*([1-4])(?!\d)/.exec(label.replace(year[0], " "));
  return Number(year[0]) * 4 + (quarter ? Number(quarter[1]) - 1 : 0);
}

/** Bills from the oldest period to the newest; bills of the same period keep the order they were saved in. */
export function chronological<B extends { label: string }>(bills: readonly B[]): B[] {
  return bills
    .map((bill, i) => ({ bill, i, rank: periodRank(bill.label) }))
    .sort((a, b) => (a.rank === b.rank ? a.i - b.i : a.rank < b.rank ? -1 : 1))
    .map((x) => x.bill);
}
