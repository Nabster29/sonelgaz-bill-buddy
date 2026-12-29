// The meter-reading reminder's dates: pure, no React Native imports, covered by reminders.test.ts.
// The reminder lives on this device only: no account, no backend.

/** How often the reminder comes back, in months. */
export type ReminderMonths = 1 | 2 | 3;
export const REMINDER_DEFAULT_MONTHS: ReminderMonths = 2;
/** The reminder arrives at this hour of the day, local time. */
export const REMINDER_HOUR = 10;

export type Reminder = { on: boolean; months: ReminderMonths; /** When the next reminder is due, in ms. */ nextAt: number };

/** `months` later, at the reminder hour; a day the month lacks (the 31st) falls on its last day. */
export function addMonths(from: number, months: number): number {
  const start = new Date(from);
  const day = start.getDate();
  const d = new Date(start.getFullYear(), start.getMonth() + months, 1, REMINDER_HOUR, 0, 0, 0);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return d.getTime();
}

/** A reminder switched on (or its frequency changed) at `now` first comes `months` later. */
export const firstDue = (now: number, months: ReminderMonths) => addMonths(now, months);

export const isDue = (reminder: Reminder | undefined, now: number) => !!reminder?.on && now >= reminder.nextAt;

/** The first date after `now` on the reminder's rhythm: where a due reminder moves once it has been shown. */
export function nextAfter(nextAt: number, months: ReminderMonths, now: number): number {
  let at = nextAt;
  // Bounded: a phone left off for years still lands on a future date.
  for (let i = 0; i < 600 && at <= now; i++) at = addMonths(at, months);
  return at;
}

/**
 * The date « Prochain rappel » shows at `now`: once a due date has passed while the app stayed open, the following one.
 * Display only: the stored date and what the phone was handed stay as they are until the app is next opened.
 */
export const nextShownAt = (reminder: Reminder, now: number) => nextAfter(reminder.nextAt, reminder.months, now);

/** The next `count` dates on the rhythm, so the phone can deliver them even when the app stays closed. */
export function upcoming(nextAt: number, months: ReminderMonths, count: number): number[] {
  const dates = [nextAt];
  while (dates.length < count) dates.push(addMonths(dates[dates.length - 1], months));
  return dates;
}

/**
 * What opening the app does with a due reminder: it always moves to its next date, and the app shows it only when
 * nothing has shown that due date yet — not the phone at its date, not another window of the app (`shownAt`, the
 * last time this device showed one).
 */
export function onOpening(reminder: Reminder | undefined, now: number, seen: { systemDelivers: boolean; shownAt: number }): { moved: Reminder; show: boolean } | null {
  if (!reminder || !isDue(reminder, now)) return null;
  const moved = { ...reminder, nextAt: nextAfter(reminder.nextAt, reminder.months, now) };
  return { moved, show: !seen.systemDelivers && seen.shownAt < reminder.nextAt };
}
