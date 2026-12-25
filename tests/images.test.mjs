import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { convertImage } from "../lib/image.ts";
import { maxImageBytes, validImageFile } from "../lib/profile-upload.ts";

test("HEIC and HEIF uploads accept missing MIME types and enforce the file limit", () => {
  for (const ext of ["HEIC", "heif"]) {
    assert.ok(validImageFile(new File(["a"], "photo." + ext)));
    assert.ok(validImageFile(new File(["a"], "photo", { type: "image/" + ext })));
  }
  assert.equal(validImageFile(new File([new Uint8Array(maxImageBytes + 1)], "large.heic")), false);
});

test("a renamed non-image cannot pass the server decoder", async () => {
  await assert.rejects(convertImage(Buffer.from("not a HEIC file"), "photo"));
});

test("JPEG, PNG and WebP still produce WebP profile photos and moodboards", async () => {
  for (const format of ["jpeg", "png", "webp"]) {
    const image = await sharp({ create: {
      width: 800, height: 400, channels: 3, background: "blue",
    } }).toFormat(format).toBuffer();
    for (const kind of ["photo", "board"]) {
      const meta = await sharp(await convertImage(image, kind)).metadata();
      assert.equal(meta.format, "webp");
      assert.equal(meta.width, kind === "photo" ? 600 : 800);
    }
  }
});
