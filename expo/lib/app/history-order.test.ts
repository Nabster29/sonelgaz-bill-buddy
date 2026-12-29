import { expect, test } from "bun:test";

import { chronological, periodRank } from "./history-order";

const labels = (list: string[]) => chronological(list.map((label) => ({ label }))).map((b) => b.label);

test("bills go from the oldest period to the newest", () => {
  expect(labels(["T4 2023", "T1 2025", "T4 2026", "T1 2026", "T3 2024"])).toEqual(["T4 2023", "T3 2024", "T1 2025", "T1 2026", "T4 2026"]);
});

test("a period that cannot be read goes last, in saving order", () => {
  expect(labels(["hiver", "T2 2024", "été", "T1 2024"])).toEqual(["T1 2024", "T2 2024", "hiver", "été"]);
  expect(periodRank("t3 2024")).toBe(periodRank("T3 2024"));
});
