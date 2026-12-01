const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];
/** What the user may pick (phone photos are large); it is shrunk before upload. */
const MAX_INPUT_BYTES = 10 * 1024 * 1024;
/** The server's own limit. */
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const MAX_DIMENSION = 1200;

export type ProductImageError = "invalidType" | "tooLarge" | null;

export function validateProductImage(file: Pick<File, "type" | "size">): ProductImageError {
  if (!ALLOWED_TYPES.includes(file.type)) return "invalidType";
  if (file.size > MAX_INPUT_BYTES) return "tooLarge";
  return null;
}

/**
 * Scales the picture down to at most 1200px and re-encodes it, so a 6 MB phone
 * photo uploads as a small file. Returns null when it can't be read or is
 * still over the server's limit.
 */
export async function prepareProductImage(file: File): Promise<File | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  let blob = await encode("image/webp");
  if (!blob || blob.type !== "image/webp") {
    // This browser can't write WebP. JPEG has no transparency, so paint white behind the picture.
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    blob = await encode("image/jpeg");
  }
  if (!blob || blob.size > MAX_UPLOAD_BYTES) return null;
  const extension = blob.type === "image/webp" ? "webp" : "jpg";
  return new File([blob], `product.${extension}`, { type: blob.type });
}

/**
 * A square, compressed copy from Cloudinary at `size` px (twice that for sharp
 * screens), so lists never download the full picture. Other URLs pass through.
 */
export function productThumbnailUrl(url: string, size: number): string {
  const marker = "/image/upload/";
  if (!url.includes("res.cloudinary.com") || !url.includes(marker)) return url;
  const px = size * 2;
  return url.replace(marker, `${marker}c_pad,b_white,w_${px},h_${px},q_auto,f_auto/`);
}
