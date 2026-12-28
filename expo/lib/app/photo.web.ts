import * as manipulator from "expo-image-manipulator";
import * as picker from "expo-image-picker";

import { shrinkPhoto } from "./photo-shrink";

export type Photo = { imageBase64: string; mimeType: "image/jpeg" | "image/png" | "image/webp" };
export type PhotoResult = { photo: Photo } | { problem: "unavailable" | "denied" | "cancelled" | "unreadable" };

/** The browser has one way in: its file chooser, which also offers the camera on a phone. */
export async function getPhoto(_source: "camera" | "library"): Promise<PhotoResult> {
  const result = await picker.launchImageLibraryAsync({ mediaTypes: ["images"] });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return { problem: "cancelled" };
  try {
    const imageBase64 = await shrinkPhoto(manipulator, asset);
    return imageBase64 ? { photo: { imageBase64, mimeType: "image/jpeg" } } : { problem: "unreadable" };
  } catch {
    return { problem: "unreadable" };
  }
}
