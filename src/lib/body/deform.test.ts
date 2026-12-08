import { describe, expect, it } from "vitest";
import { deformMannequin } from "./deform";
import { DEFAULT_BODY, LANDMARKS } from "./shape";

const H = DEFAULT_BODY.height;
// Two body points (at the waist) and one arm point, as x, y, z.
const base = new Float32Array([0.1, LANDMARKS.waist * H, 0.05, -0.1, LANDMARKS.waist * H, 0.05, 0.2, 1.0, 0.0]);
const armWeights = new Float32Array([0, 0, 1]);

function deform(changes: Partial<typeof DEFAULT_BODY>) {
  const out = new Float32Array(base.length);
  deformMannequin(base, armWeights, { ...DEFAULT_BODY, ...changes }, out);
  return out;
}

describe("deformMannequin", () => {
  it("leaves the default mannequin unchanged", () => {
    const out = deform({});
    out.forEach((v, i) => expect(v).toBeCloseTo(base[i]));
  });

  it("widens the waist on both sides, and deepens it a little less", () => {
    const out = deform({ waist: 1.2 });
    expect(out[0]).toBeCloseTo(0.12);
    expect(out[3]).toBeCloseTo(-0.12);
    expect(out[2]).toBeCloseTo(0.05 * 1.16);
  });

  it("keeps the arms the same thickness: a waist change doesn't move them", () => {
    const out = deform({ waist: 1.3 });
    expect(out[6]).toBeCloseTo(0.2);
  });

  it("scales every point with height", () => {
    const out = deform({ height: H * 1.1 });
    expect(out[1]).toBeCloseTo(base[1] * 1.1);
    expect(out[7]).toBeCloseTo(1.1);
  });
});
