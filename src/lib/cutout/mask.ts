// The maths around the background-removal model, kept free of browser APIs so it can be unit tested.

/** The model looks at a square image of this size. */
export const MODEL_SIZE = 1024;

// ISNet expects each colour shifted from 0..1 to -0.5..0.5.
const MEAN = [0.5, 0.5, 0.5] as const;
const STD = [1, 1, 1] as const;

/**
 * Turns RGBA pixels (already resized to size x size) into the model's input:
 * three separate colour planes ("CHW" layout), each normalised.
 */
export function toModelInput(rgba: Uint8ClampedArray, size = MODEL_SIZE): Float32Array {
  const plane = size * size;
  const out = new Float32Array(plane * 3);
  for (let i = 0; i < plane; i++) {
    for (let c = 0; c < 3; c++) {
      out[c * plane + i] = (rgba[i * 4 + c] / 255 - MEAN[c]) / STD[c];
    }
  }
  return out;
}

/** The model gives each pixel a value from 0 (background) to 1 (the item); this scales it to 0-255 transparency. */
export function probabilitiesToAlpha(values: ArrayLike<number>): Uint8ClampedArray {
  const alpha = new Uint8ClampedArray(values.length);
  for (let i = 0; i < values.length; i++) alpha[i] = Math.round(values[i] * 255); // Uint8ClampedArray clamps to 0-255.
  return alpha;
}

export type Box = { x: number; y: number; width: number; height: number };

/** The smallest box holding every pixel more visible than `threshold`, plus a margin. Null if nothing is visible. */
export function visibleBounds(alpha: ArrayLike<number>, width: number, height: number, threshold = 8, margin = 4): Box | null {
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (alpha[y * width + x] > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const x = Math.max(0, minX - margin);
  const y = Math.max(0, minY - margin);
  return { x, y, width: Math.min(width, maxX + margin + 1) - x, height: Math.min(height, maxY + margin + 1) - y };
}

/** Scales a size down (never up) so its longer side is at most `max`. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
