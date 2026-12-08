import { describe, expect, it } from "vitest";
import { DEFAULT_BODY, LANDMARKS, regionAt, silhouetteHalfWidth } from "./shape";

describe("silhouetteHalfWidth", () => {
  it("is widest at the shoulders and narrowest at the waist on the torso", () => {
    const H = DEFAULT_BODY.height;
    const waist = silhouetteHalfWidth(DEFAULT_BODY, LANDMARKS.waist * H);
    const hips = silhouetteHalfWidth(DEFAULT_BODY, LANDMARKS.hip * H);
    const shoulders = silhouetteHalfWidth(DEFAULT_BODY, 0.795 * H);
    expect(waist).toBeLessThan(hips);
    expect(hips).toBeLessThan(shoulders);
  });

  it("grows when the hips slider goes up", () => {
    const y = LANDMARKS.hip * DEFAULT_BODY.height;
    const wider = { ...DEFAULT_BODY, hips: 1.2 };
    expect(silhouetteHalfWidth(wider, y)).toBeCloseTo(silhouetteHalfWidth(DEFAULT_BODY, y) * 1.2);
  });

  it("is positive all the way down the legs", () => {
    for (let y = 0.05; y < 0.8; y += 0.05) {
      expect(silhouetteHalfWidth(DEFAULT_BODY, y)).toBeGreaterThan(0);
    }
  });
});

describe("regionAt", () => {
  it("maps heights on the body to the measurement a drag changes", () => {
    const H = DEFAULT_BODY.height;
    expect(regionAt(DEFAULT_BODY, 0.95 * H)).toBe("height");
    expect(regionAt(DEFAULT_BODY, 0.8 * H)).toBe("shoulders");
    expect(regionAt(DEFAULT_BODY, 0.72 * H)).toBe("bust");
    expect(regionAt(DEFAULT_BODY, 0.62 * H)).toBe("waist");
    expect(regionAt(DEFAULT_BODY, 0.5 * H)).toBe("hips");
    expect(regionAt(DEFAULT_BODY, 0.2 * H)).toBe("legs");
  });
});
