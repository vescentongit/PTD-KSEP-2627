export const maxImageBytes = 10 * 1024 * 1024;

// Leave room for multipart headers and profile fields below Vercel's default limit.
const requestBudget = 4_000_000;

async function shrink(file: File, width: number, budget: number) {
  const image = await createImageBitmap(file).catch(() => {
    throw Error("Could not read the image. Please choose another file.");
  });
  try {
    if (image.width * image.height > 32_000_000)
      throw Error("Choose an image up to 32 MP.");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw Error("Unable to resize the image on this device.");
    let scale = Math.min(1, width / image.width, 2000 / image.height);
    for (let attempt = 0; attempt < 6; attempt++) {
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", attempt ? 0.86 : 0.94),
      );
      if (blob && blob.size <= budget) return blob;
      scale *= 0.8;
    }
    throw Error("Unable to compress the image. Try a smaller file.");
  } finally {
    image.close();
  }
}

export async function prepareProfileImages(form: FormData) {
  const photo = form.get("photo");
  const board = form.get("board");
  for (const file of [photo, board]) {
    if (!(file instanceof File) || !file.size) continue;
    if (file.size > maxImageBytes || !["image/jpeg", "image/png", "image/webp"].includes(file.type))
      throw Error("Upload a JPG, PNG, or WebP file up to 10 MB per image.");
  }
  let remaining = requestBudget;
  if (photo instanceof File && photo.size) {
    const budget = board instanceof File && board.size
      ? Math.max(1_000_000, remaining - board.size)
      : remaining;
    const result = photo.size > budget ? await shrink(photo, 600, budget) : photo;
    if (result !== photo) form.set("photo", result, "photo");
    remaining -= result.size;
  }
  if (board instanceof File && board.size > remaining)
    form.set("board", await shrink(board, 2000, remaining), "board");
}
