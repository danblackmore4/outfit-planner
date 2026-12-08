import { describe, expect, it } from "vitest";
import { fitWithin, probabilitiesToAlpha, toModelInput, visibleBounds } from "./mask";

describe("model input", () => {
  it("splits pixels into normalised colour planes", () => {
    const rgba = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]); // red, blue
    const input = toModelInput(rgba, 1);
    expect(input).toHaveLength(3);
    expect(input[0]).toBeCloseTo(0.5);
    expect(input[1]).toBeCloseTo(-0.5);
    expect(toModelInput(rgba.slice(4), 1)[2]).toBeCloseTo(0.5);
  });
});

describe("model output", () => {
  it("turns the model's 0 to 1 values into transparency", () => {
    expect(Array.from(probabilitiesToAlpha([0, 0.5, 1, 1.2, -0.1]))).toEqual([0, 128, 255, 255, 0]);
  });
});

describe("cropping", () => {
  it("finds the visible part with a margin", () => {
    const alpha = new Uint8Array(10 * 10);
    alpha[3 * 10 + 4] = 255;
    alpha[6 * 10 + 7] = 255;
    expect(visibleBounds(alpha, 10, 10, 8, 1)).toEqual({ x: 3, y: 2, width: 6, height: 6 });
    expect(visibleBounds(new Uint8Array(4), 2, 2)).toBeNull();
  });

  it("shrinks big images but never enlarges small ones", () => {
    expect(fitWithin(3000, 1500, 1200)).toEqual({ width: 1200, height: 600 });
    expect(fitWithin(300, 200, 1200)).toEqual({ width: 300, height: 200 });
  });
});
