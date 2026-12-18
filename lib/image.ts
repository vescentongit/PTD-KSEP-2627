import sharp from "sharp";
import { ensure } from "./rules";

export async function convertImage(data: Buffer, kind: "photo" | "board") {
  const image = sharp(data, { limitInputPixels: 32000000 });
  ensure(["png", "jpeg", "webp"].includes((await image.metadata()).format));
  return image
    .rotate()
    .resize(kind === "photo" ? 600 : 2000, 2000, {
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 88 })
    .toBuffer();
}
