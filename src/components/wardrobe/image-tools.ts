// Browser-only helpers for turning photos into cut-outs.

import { MODEL_SIZE, fitWithin, visibleBounds } from "@/lib/cutout/mask";

/** Photos are worked on at most this size, which keeps the brush fast on phones. */
const WORKING_SIZE = 1600;
/** Saved cut-outs are at most this size, which keeps storage small. */
const SAVED_SIZE = 1200;

function canvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}

function context(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser can't draw images.");
  return ctx;
}

/** Opens a photo (upright, even from a phone camera) at a workable size. */
export async function openImage(blob: Blob): Promise<ImageBitmap> {
  const original = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const { width, height } = fitWithin(original.width, original.height, WORKING_SIZE);
  if (width === original.width) return original;
  const scaled = await createImageBitmap(original, { resizeWidth: width, resizeHeight: height, resizeQuality: "high" });
  original.close();
  return scaled;
}

/** The photo squashed to the model's square size, as raw RGBA pixels. */
export function modelPixels(image: ImageBitmap): ArrayBuffer {
  const c = canvas(MODEL_SIZE, MODEL_SIZE);
  const ctx = context(c);
  ctx.drawImage(image, 0, 0, MODEL_SIZE, MODEL_SIZE);
  return ctx.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE).data.buffer as ArrayBuffer;
}

/** A mask that keeps everything: used before the model has run, or if it can't. */
export function fullMask(image: ImageBitmap): HTMLCanvasElement {
  const c = canvas(image.width, image.height);
  const ctx = context(c);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Turns the model's square transparency map into a mask the size of the photo. */
export function maskFromAlpha(alpha: Uint8ClampedArray, image: ImageBitmap): HTMLCanvasElement {
  const square = canvas(MODEL_SIZE, MODEL_SIZE);
  const pixels = new ImageData(MODEL_SIZE, MODEL_SIZE);
  for (let i = 0; i < alpha.length; i++) {
    pixels.data[i * 4] = 255;
    pixels.data[i * 4 + 1] = 255;
    pixels.data[i * 4 + 2] = 255;
    pixels.data[i * 4 + 3] = alpha[i];
  }
  context(square).putImageData(pixels, 0, 0);
  const mask = canvas(image.width, image.height);
  const ctx = context(mask);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(square, 0, 0, image.width, image.height);
  return mask;
}

export type Cutout = { blob: Blob; width: number; height: number; extension: "webp" | "png" };

/** The finished cut-out: photo cut to the mask, cropped to the item, shrunk, and compressed. */
export async function exportCutout(image: ImageBitmap, mask: HTMLCanvasElement): Promise<Cutout> {
  const full = canvas(image.width, image.height);
  const ctx = context(full);
  ctx.drawImage(image, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, 0, 0);

  const alpha = ctx.getImageData(0, 0, full.width, full.height).data;
  const alphaOnly = new Uint8Array(full.width * full.height);
  for (let i = 0; i < alphaOnly.length; i++) alphaOnly[i] = alpha[i * 4 + 3];
  const box = visibleBounds(alphaOnly, full.width, full.height);
  if (!box) throw new Error("Nothing is left of the picture. Use Restore to bring the item back.");

  const size = fitWithin(box.width, box.height, SAVED_SIZE);
  const out = canvas(size.width, size.height);
  const outCtx = context(out);
  outCtx.imageSmoothingQuality = "high";
  outCtx.drawImage(full, box.x, box.y, box.width, box.height, 0, 0, size.width, size.height);

  // WebP keeps transparency at a fraction of PNG's size. Safari can't make WebP, so it gets PNG.
  const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/webp", 0.9));
  if (blob?.type === "image/webp") return { blob, ...size, extension: "webp" };
  const png = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/png"));
  if (!png) throw new Error("Couldn't save the picture.");
  return { blob: png, ...size, extension: "png" };
}
