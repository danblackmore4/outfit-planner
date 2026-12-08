import {
  type BodyShape,
  DEFAULT_BODY,
  armCenterX,
  silhouetteHalfWidth,
  widthMultiplier,
} from "@/lib/body/shape";
import type { Region } from "./garments";

/** How far beyond the body's edge (metres) a point switches from following the torso to following the arm. */
const ARM_BLEND = 0.04;

/**
 * Moves a point of a clothing image from the default mannequin onto the user's body.
 *
 * - Heights scale with the body's height.
 * - Inside the body's outline, widths scale with the slider for that height,
 *   exactly as the mannequin itself does.
 * - Outside the outline (sleeves), points move with the arm instead, so
 *   sleeves follow the arms rather than the waist and hips.
 *
 * This is the "paper doll" fit: no physics, but clothes follow the body's shape.
 */
export function fitPoint(x: number, y: number, shape: BodyShape): [number, number] {
  const k = shape.height / DEFAULT_BODY.height;
  const fittedY = y * k;
  const width = silhouetteHalfWidth(DEFAULT_BODY, y);
  const ax = Math.abs(x);
  const sign = x < 0 ? -1 : 1;
  const ratio = widthMultiplier(shape, y / DEFAULT_BODY.height);

  if (ax <= width) {
    return [x * ratio, fittedY];
  }

  const armMove = armCenterX(shape, fittedY) - armCenterX(DEFAULT_BODY, y);
  const blend = Math.min(1, (ax - width) / ARM_BLEND);
  const shift = (1 - blend) * width * (ratio - 1) + blend * armMove;
  return [sign * (ax + shift), fittedY];
}

/** The fitted region's vertical centre and edges, before the user moves or resizes it. */
export function fittedSpan(region: Region, shape: BodyShape): { centerY: number; top: number; bottom: number } {
  const k = shape.height / DEFAULT_BODY.height;
  const top = region.y1 * k;
  const bottom = region.y0 * k;
  return { centerY: (top + bottom) / 2, top, bottom };
}
