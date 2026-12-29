// The phone's side of the meter reminder: the system delivers it at its date, even when the app is closed.
import { askNotificationPermission, defineNotifications } from "@/lib/os/notifications";

export type ReminderAccess = "granted" | "denied" | "unsupported";

/** The app's only kind of notification. */
export const meterNotifications = defineNotifications({ meter: { label: "Rappels de relevé du compteur" } });

/** True where the system itself delivers the reminder at its date. */
export const deliversWhenClosed = true;

export async function askReminderAccess(): Promise<ReminderAccess> {
  try {
    return (await askNotificationPermission()) ? "granted" : "denied";
  } catch {
    return "unsupported";
  }
}

/** The phone already delivered the reminder at its date: nothing more to show on opening. */
export async function showReminderNow(_text: string, _title: string): Promise<boolean> {
  return false;
}

/** One app, one copy of the reminder: nothing else on the phone could have shown it. */
export const lastShownAt = () => 0;
export function markShown(_at: number) {}
