import * as picker from "expo-image-picker";

export type Photo = { imageBase64: string; mimeType: "image/jpeg" | "image/png" | "image/webp" };
export type PhotoResult = { photo: Photo } | { problem: "unavailable" | "denied" | "cancelled" };

/** The browser has one way in: its file chooser, which also offers the camera on a phone. */
export async function getPhoto(_source: "camera" | "library"): Promise<PhotoResult> {
  const result = await picker.launchImageLibraryAsync({ mediaTypes: ["images"], base64: true, quality: 0.5 });
  const asset = result.canceled ? undefined : result.assets[0];
  const data = asset?.base64 ?? asset?.uri.split(",")[1];
  if (!asset || !data) return { problem: "cancelled" };
  const type = asset.mimeType ?? /^data:([^;]+)/.exec(asset.uri)?.[1];
  return { photo: { imageBase64: data, mimeType: type === "image/png" || type === "image/webp" ? type : "image/jpeg" } };
}
