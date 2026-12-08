import { type BodyShape, DEFAULT_BODY, armLine, silhouetteHalfWidth } from "@/lib/body/shape";
import type { Region } from "./garments";

/** How far beyond the body's edge (metres) a point switches from following the torso to following the arm. */
const ARM_BLEND = 0.04;

/** x of the arm's centre line at height y (right arm), clamped to the shoulder and wrist. */
export function armCenterX(shape: BodyShape, y: number): number {
  const { shoulder, wrist } = armLine(shape);
  if (y >= shoulder[1]) return shoulder[0];
  if (y <= wrist[1]) return wrist[0];
  const t = (shoulder[1] - y) / (shoulder[1] - wrist[1]);
  return shoulder[0] + (wrist[0] - shoulder[0]) * t;
}

/**
 * Moves a point of a clothing image from the default body onto the user's body.
 *
 * - Heights scale with the body's height.
 * - Inside the body's outline, widths scale row by row with how much wider or
 *   narrower the user's silhouette is at that height.
 * - Outside the outline (sleeves), points shift with the arm instead, so
 *   sleeves follow the arms rather than the waist and hips.
 *
 * This is the "paper doll" fit: no physics, but clothes follow the body's shape.
 */
export function fitPoint(x: number, y: number, shape: BodyShape): [number, number] {
  const k = shape.height / DEFAULT_BODY.height;
  const fittedY = y * k;
  const width = silhouetteHalfWidth(DEFAULT_BODY, y);
  const fittedWidth = silhouetteHalfWidth(shape, fittedY);
  const ax = Math.abs(x);
  const sign = x < 0 ? -1 : 1;

  if (ax <= width) {
    return [x * (fittedWidth / width), fittedY];
  }

  const armShift = armCenterX(shape, fittedY) - armCenterX(DEFAULT_BODY, y);
  const blend = Math.min(1, (ax - width) / ARM_BLEND);
  const shift = (1 - blend) * (fittedWidth - width) + blend * armShift;
  return [sign * (ax + shift), fittedY];
}

/** The fitted region's vertical centre and edges, before the user moves or resizes it. */
export function fittedSpan(region: Region, shape: BodyShape): { centerY: number; top: number; bottom: number } {
  const k = shape.height / DEFAULT_BODY.height;
  const top = region.y1 * k;
  const bottom = region.y0 * k;
  return { centerY: (top + bottom) / 2, top, bottom };
}
