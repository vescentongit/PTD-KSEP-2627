import init from "libheif-js/libheif-wasm/libheif-bundle.mjs";

const library = init();

export async function decodeHeif(bytes: Uint8Array) {
  const heif = await library;
  const decoder = new heif.HeifDecoder();
  const frames = decoder.decode(bytes);
  try {
    const frame = frames.find((item) => item.is_primary()) ?? frames[0];
    if (!frame) throw Error("Could not read this HEIF image.");
    const width = frame.get_width();
    const height = frame.get_height();
    if (width < 1 || height < 1 || width * height > 32_000_000)
      throw Error("Choose an image up to 32 MP.");
    const data = new Uint8ClampedArray(width * height * 4);
    await new Promise<void>((resolve, reject) => {
      frame.display({ width, height, data }, (result) =>
        result ? resolve() : reject(Error("Could not decode this HEIF image.")),
      );
    });
    return { width, height, data };
  } finally {
    for (const frame of frames) frame.free();
    if (decoder.decoder) heif.heif_context_free(decoder.decoder);
  }
}
