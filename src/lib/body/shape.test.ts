import { describe, expect, it } from "vitest";
import { ARM_LINE } from "./mannequin-profile";
import {
  CHROME,
  DEFAULT_BODY,
  sectionAt,
  sectionRange,
  LANDMARKS,
  armCenterX,
  regionAt,
  silhouetteHalfWidth,
  widthMultiplier,
} from "./shape";

const H = DEFAULT_BODY.height;

describe("the default mannequin", () => {
  it("has a waist narrower than its hips", () => {
    expect(silhouetteHalfWidth(DEFAULT_BODY, LANDMARKS.waist * H)).toBeLessThan(
      silhouetteHalfWidth(DEFAULT_BODY, LANDMARKS.hip * H),
    );
  });

  it("has no width change anywhere", () => {
    for (let f = 0; f <= 1; f += 0.05) expect(widthMultiplier(DEFAULT_BODY, f)).toBeCloseTo(1);
  });

  it("is positive all the way up", () => {
    for (let y = 0.02; y < H; y += 0.05) expect(silhouetteHalfWidth(DEFAULT_BODY, y)).toBeGreaterThan(0);
  });
});

describe("sliders", () => {
  it("each change their own part of the body", () => {
    const wider = { ...DEFAULT_BODY, hips: 1.2 };
    const hipY = LANDMARKS.hip * H;
    expect(silhouetteHalfWidth(wider, hipY)).toBeCloseTo(silhouetteHalfWidth(DEFAULT_BODY, hipY) * 1.2);
    const bustY = LANDMARKS.bust * H;
    expect(silhouetteHalfWidth(wider, bustY)).toBeCloseTo(silhouetteHalfWidth(DEFAULT_BODY, bustY));
  });

  it("never change the neck and head", () => {
    const changed = { ...DEFAULT_BODY, shoulders: 1.3, bust: 1.3 };
    expect(widthMultiplier(changed, 0.9)).toBe(1);
  });

  it("move the arms out with wider shoulders, and further down with wider hips", () => {
    const wideShoulders = { ...DEFAULT_BODY, shoulders: 1.3 };
    const shoulderY = ARM_LINE.shoulder[1];
    expect(armCenterX(wideShoulders, shoulderY)).toBeGreaterThan(armCenterX(DEFAULT_BODY, shoulderY));

    const wideHips = { ...DEFAULT_BODY, hips: 1.3 };
    const wristY = ARM_LINE.wrist[1];
    expect(armCenterX(wideHips, wristY)).toBeGreaterThan(armCenterX(DEFAULT_BODY, wristY));
    expect(armCenterX(wideHips, shoulderY)).toBeCloseTo(armCenterX(DEFAULT_BODY, shoulderY));
  });
});

describe("regionAt", () => {
  it("maps heights on the body to the measurement a drag changes", () => {
    expect(regionAt(DEFAULT_BODY, 0.95 * H)).toBe("height");
    expect(regionAt(DEFAULT_BODY, 0.8 * H)).toBe("shoulders");
    expect(regionAt(DEFAULT_BODY, LANDMARKS.bust * H)).toBe("bust");
    expect(regionAt(DEFAULT_BODY, LANDMARKS.waist * H)).toBe("waist");
    expect(regionAt(DEFAULT_BODY, LANDMARKS.hip * H)).toBe("hips");
    expect(regionAt(DEFAULT_BODY, 0.2 * H)).toBe("calves");
  });
});

describe("sectionAt", () => {
  it("splits the body into sections from feet to head", () => {
    expect(sectionAt(0.2)).toBe("calves");
    expect(sectionAt(0.35)).toBe("thighs");
    expect(sectionAt(0.5)).toBe("hips");
    expect(sectionAt(0.64)).toBe("waist");
    expect(sectionAt(0.73)).toBe("bust");
    expect(sectionAt(0.8)).toBe("shoulders");
    expect(sectionAt(0.95)).toBe("height");
  });

  it("scales with the body's height", () => {
    const tall = { ...DEFAULT_BODY, height: 1.9 };
    expect(regionAt(tall, 0.64 * 1.9)).toBe("waist");
  });

  it("starts with the chrome finish", () => {
    expect(DEFAULT_BODY.skinTone).toBe(CHROME);
  });
});

describe("sectionRange", () => {
  it("matches sectionAt inside each section", () => {
    for (const key of ["calves", "thighs", "hips", "waist", "bust", "shoulders", "height"] as const) {
      const [bottom, top] = sectionRange(key);
      expect(sectionAt((Math.max(bottom, 0) + Math.min(top, 1)) / 2)).toBe(key);
    }
  });
});

describe("thighs and calves", () => {
  it("reshape their own part of the leg", () => {
    const thighs = { ...DEFAULT_BODY, thighs: 1.3 };
    expect(widthMultiplier(thighs, 0.36)).toBeCloseTo(1.3);
    expect(widthMultiplier(thighs, 0.15)).toBeCloseTo(1);
    const calves = { ...DEFAULT_BODY, calves: 1.3 };
    expect(widthMultiplier(calves, 0.15)).toBeCloseTo(1.3);
    expect(widthMultiplier(calves, 0.36)).toBeCloseTo(1);
  });
});
