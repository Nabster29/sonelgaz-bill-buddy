import { requireOptionalNativeModule } from "expo";
import { Share } from "react-native";

/** Hands the CSV text to the phone's share sheet. */
export async function exportCsv(csv: string, title: string): Promise<boolean> {
  try {
    await Share.share({ message: csv, title });
    return true;
  } catch {
    return false;
  }
}

/** Opens the phone's print dialog, where the page can be saved as a PDF. False when printing is not in this build yet. */
export async function printHtml(html: string): Promise<boolean> {
  if (!requireOptionalNativeModule("ExpoPrint")) return false;
  try {
    const print = require("expo-print") as typeof import("expo-print");
    await print.printAsync({ html });
    return true;
  } catch {
    return false;
  }
}
