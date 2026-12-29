import { describe, expect, test } from "bun:test";

import { addMonths, firstDue, isDue, nextAfter, nextShownAt, onOpening, REMINDER_DEFAULT_MONTHS, upcoming } from "./reminders";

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

  describe("a due reminder appears once", () => {
    const reminder = { on: true, months: 2 as const, nextAt: at(2026, 3, 15) };
    const opened = at(2026, 3, 16, 9);

    test("the phone delivered it at its date: opening the app shows nothing more, and moves on", () => {
      const due = onOpening(reminder, opened, { systemDelivers: true, shownAt: 0 });
      expect(due?.show).toBe(false);
      expect(due?.moved.nextAt).toBe(at(2026, 5, 15));
      // The next opening has nothing left to show either.
      expect(onOpening(due?.moved, opened + 60_000, { systemDelivers: true, shownAt: 0 })).toBeNull();
    });

    test("where nothing delivers it, the first opening shows it and a second window does not", () => {
      expect(onOpening(reminder, opened, { systemDelivers: false, shownAt: 0 })?.show).toBe(true);
      // A window that still holds the same due date, after another one showed it.
      const second = onOpening(reminder, opened + 5_000, { systemDelivers: false, shownAt: opened });
      expect(second?.show).toBe(false);
      expect(second?.moved.nextAt).toBe(at(2026, 5, 15));
    });

    test("the following due date is shown again", () => {
      const next = { ...reminder, nextAt: at(2026, 5, 15) };
      expect(onOpening(next, at(2026, 5, 15, 12), { systemDelivers: false, shownAt: opened })?.show).toBe(true);
    });

    test("nothing happens before the date or when switched off", () => {
      expect(onOpening(reminder, at(2026, 3, 14), { systemDelivers: false, shownAt: 0 })).toBeNull();
      expect(onOpening({ ...reminder, on: false }, opened, { systemDelivers: false, shownAt: 0 })).toBeNull();
    });
  });

  describe("the date « Prochain rappel » shows while the app stays open", () => {
    const reminder = { on: true, months: 2 as const, nextAt: at(2026, 3, 15) };

    test("before the due date it is the due date", () => {
      expect(nextShownAt(reminder, at(2026, 3, 14))).toBe(at(2026, 3, 15));
    });

    test("once the due date has passed it is the following one, and the reminder itself is untouched", () => {
      expect(nextShownAt(reminder, at(2026, 3, 15) + 1_000)).toBe(at(2026, 5, 15));
      expect(reminder.nextAt).toBe(at(2026, 3, 15));
    });
  });
});
