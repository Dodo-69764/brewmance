export function encodeCanvas(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

async function scale(img: ImageBitmap, longSide: number, type: string, quality: number) {
  const ratio = Math.min(1, longSide / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * ratio);
  canvas.height = Math.round(img.height * ratio);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await encodeCanvas(canvas, type, quality);
  return blob?.type === type ? blob : null; // browsers without WebP encoding return PNG
}

/** Makes the 1080 px display copy and 320 px thumb. Re-encoding also strips EXIF location. */
export async function resizePhoto(file: File): Promise<{ display: Blob; thumb: Blob; ext: "webp" | "jpg" }> {
  let img: ImageBitmap;
  try {
    img = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("We couldn't open that photo. Try a JPG, PNG or WebP.");
  }
  try {
    for (const [type, ext] of [["image/webp", "webp"], ["image/jpeg", "jpg"]] as const) {
      const display = await scale(img, 1080, type, 0.82);
      const thumb = display && (await scale(img, 320, type, 0.8));
      if (display && thumb) return { display, thumb, ext };
    }
  } finally {
    img.close();
  }
  throw new Error("Your browser couldn't prepare that photo.");
}
