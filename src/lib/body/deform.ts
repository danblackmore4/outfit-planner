import { type BodyShape, MODEL_HEIGHT, armShift, depthMultiplier, widthMultiplier } from "./shape";

/**
 * Reshapes the mannequin. `base` holds the default mannequin's vertex positions
 * (x, y, z, x, y, z, ...), `armWeights` says how much each vertex belongs to an
 * arm (0 to 1), and the result is written into `out`.
 *
 * Body vertices are widened or narrowed by the slider for their height. Arm
 * vertices keep their thickness and move sideways with the shoulders and hips.
 * Every vertex moves up or down with the height.
 */
export function deformMannequin(
  base: ArrayLike<number>,
  armWeights: ArrayLike<number>,
  shape: BodyShape,
  out: { [index: number]: number },
): void {
  const k = shape.height / MODEL_HEIGHT;
  const count = armWeights.length;
  for (let i = 0; i < count; i++) {
    const x = base[i * 3];
    const y = base[i * 3 + 1];
    const z = base[i * 3 + 2];
    const fraction = y / MODEL_HEIGHT;
    const w = armWeights[i];

    const bodyX = x * widthMultiplier(shape, fraction);
    const bodyZ = z * depthMultiplier(shape, fraction);
    const armX = x + Math.sign(x) * armShift(shape, y);

    out[i * 3] = bodyX + (armX - bodyX) * w;
    out[i * 3 + 1] = y * k;
    out[i * 3 + 2] = bodyZ + (z - bodyZ) * w;
  }
}
