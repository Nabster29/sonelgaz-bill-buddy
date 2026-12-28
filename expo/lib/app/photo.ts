import { requireOptionalNativeModule } from "expo";

import { shrinkPhoto } from "./photo-shrink";

export type Photo = { imageBase64: string; mimeType: "image/jpeg" | "image/png" | "image/webp" };
export type PhotoResult = { photo: Photo } | { problem: "unavailable" | "denied" | "cancelled" | "unreadable" };

// The picker and the photo shrinker are loaded only when this build of the app carries them.
const picker = requireOptionalNativeModule("ExponentImagePicker")
  ? (require("expo-image-picker") as typeof import("expo-image-picker"))
  : null;
const manipulator = requireOptionalNativeModule("ExpoImageManipulator")
  ? (require("expo-image-manipulator") as typeof import("expo-image-manipulator"))
  : null;

/** Takes or picks one photo, shrunk enough to send. Asks for the camera only when the person taps Take a photo. */
export async function getPhoto(source: "camera" | "library"): Promise<PhotoResult> {
  if (!picker || !manipulator) return { problem: "unavailable" };
  const options = { mediaTypes: ["images" as const], quality: 0.8 };
  if (source === "camera") {
    const permission = await picker.requestCameraPermissionsAsync();
    if (!permission.granted) return { problem: "denied" };
  }
  const result = source === "camera" ? await picker.launchCameraAsync(options) : await picker.launchImageLibraryAsync(options);
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return { problem: "cancelled" };
  try {
    const imageBase64 = await shrinkPhoto(manipulator, asset);
    return imageBase64 ? { photo: { imageBase64, mimeType: "image/jpeg" } } : { problem: "unreadable" };
  } catch {
    return { problem: "unreadable" };
  }
}
