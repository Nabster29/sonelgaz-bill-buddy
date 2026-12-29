import { describe, expect, test } from "bun:test";

import { addMonths, firstDue, isDue, nextAfter, REMINDER_DEFAULT_MONTHS, upcoming } from "./reminders";

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h, 0, 0, 0).getTime();

describe("meter reminder", () => {
  test("defaults to every 2 months", () => {
    expect(REMINDER_DEFAULT_MONTHS).toBe(2);
    expect(firstDue(at(2026, 12, 29, 15), REMINDER_DEFAULT_MONTHS)).toBe(at(2027, 2, 28));
  });

  test("monthly, every 2 months and quarterly", () => {
    const now = at(2026, 1, 15, 8);
    expect(firstDue(now, 1)).toBe(at(2026, 2, 15));
    expect(firstDue(now, 2)).toBe(at(2026, 3, 15));
    expect(firstDue(now, 3)).toBe(at(2026, 4, 15));
  });

  test("a day the month lacks falls on its last day", () => {
    expect(addMonths(at(2026, 1, 31), 1)).toBe(at(2026, 2, 28));
  });

  test("is due only when on and the date has come", () => {
    const reminder = { on: true, months: 2 as const, nextAt: at(2026, 3, 15) };
    expect(isDue(reminder, at(2026, 3, 14))).toBe(false);
    expect(isDue(reminder, at(2026, 3, 15))).toBe(true);
    expect(isDue({ ...reminder, on: false }, at(2026, 6, 1))).toBe(false);
    expect(isDue(undefined, at(2026, 6, 1))).toBe(false);
  });

  test("a shown reminder moves to the next future date on its rhythm", () => {
    expect(nextAfter(at(2026, 3, 15), 2, at(2026, 3, 20))).toBe(at(2026, 5, 15));
    // The app stayed closed for several periods.
    expect(nextAfter(at(2026, 3, 15), 2, at(2026, 8, 1))).toBe(at(2026, 9, 15));
    expect(nextAfter(at(2026, 3, 15), 2, at(2026, 1, 1))).toBe(at(2026, 3, 15));
  });

  test("lists the coming dates", () => {
    expect(upcoming(at(2026, 3, 15), 3, 3)).toEqual([at(2026, 3, 15), at(2026, 6, 15), at(2026, 9, 15)]);
  });
});
