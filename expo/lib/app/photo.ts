import { requireOptionalNativeModule } from "expo";

export type Photo = { imageBase64: string; mimeType: "image/jpeg" | "image/png" | "image/webp" };
export type PhotoResult = { photo: Photo } | { problem: "unavailable" | "denied" | "cancelled" };

// The picker is loaded only when this build of the app carries it.
const picker = requireOptionalNativeModule("ExponentImagePicker")
  ? (require("expo-image-picker") as typeof import("expo-image-picker"))
  : null;

const mime = (value: string | undefined): Photo["mimeType"] =>
  value === "image/png" || value === "image/webp" ? value : "image/jpeg";

/** Takes or picks one photo, shrunk enough to send. Asks for the camera only when the person taps Take a photo. */
export async function getPhoto(source: "camera" | "library"): Promise<PhotoResult> {
  if (!picker) return { problem: "unavailable" };
  const options = { mediaTypes: ["images" as const], base64: true, quality: 0.5 };
  if (source === "camera") {
    const permission = await picker.requestCameraPermissionsAsync();
    if (!permission.granted) return { problem: "denied" };
  }
  const result = source === "camera" ? await picker.launchCameraAsync(options) : await picker.launchImageLibraryAsync(options);
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset?.base64) return { problem: "cancelled" };
  return { photo: { imageBase64: asset.base64, mimeType: mime(asset.mimeType) } };
}
