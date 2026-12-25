import sharp from "sharp";
import { ensure } from "./rules.ts";

export async function convertImage(data: Buffer, kind: "photo" | "board") {
  let image = sharp(data, { limitInputPixels: 32000000 });
  const { format, compression } = await image.metadata();
  if (format === "heif" && compression === "hevc") {
    // The prebuilt Sharp binary reads HEIF metadata but lacks the HEVC decoder.
    const { decodeHeif } = await import("./heif.ts");
    const pixels = await decodeHeif(data);
    image = sharp(pixels.data, {
      raw: { width: pixels.width, height: pixels.height, channels: 4 },
    });
  } else {
    ensure(["png", "jpeg", "webp"].includes(format));
  }
  return image
    .rotate()
    .resize(kind === "photo" ? 600 : 2000, 2000, {
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 88 })
    .toBuffer();
}
