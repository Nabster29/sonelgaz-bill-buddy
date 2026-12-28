import type * as Manipulator from "expo-image-manipulator";

// The server accepts about 1 MB per call, and a phone camera photo is several times that.
// A bill stays readable at 1600 px on its long side; smaller sizes are fallbacks for busy photos.
const LONG_SIDES = [1600, 1200, 900];
export const MAX_BASE64_LENGTH = 900_000;

type Source = { uri: string; width: number; height: number };

/** Returns the photo as a JPEG small enough to send, or null when it cannot be made small enough. */
export async function shrinkPhoto(manipulator: typeof Manipulator, source: Source): Promise<string | null> {
  for (const side of LONG_SIDES) {
    const context = manipulator.ImageManipulator.manipulate(source.uri);
    if (Math.max(source.width, source.height) > side) {
      context.resize(source.width >= source.height ? { width: side } : { height: side });
    }
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ compress: 0.6, format: manipulator.SaveFormat.JPEG, base64: true });
    if (saved.base64 && saved.base64.length <= MAX_BASE64_LENGTH) return saved.base64;
  }
  return null;
}
