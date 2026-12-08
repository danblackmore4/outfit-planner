import { describe, expect, it } from "vitest";
import { DEFAULT_BODY, LANDMARKS } from "@/lib/body/shape";
import { fitPoint } from "./fit";

describe("fitPoint", () => {
  it("leaves points unchanged on the default body", () => {
    const [x, y] = fitPoint(0.12, 1.1, DEFAULT_BODY);
    expect(x).toBeCloseTo(0.12);
    expect(y).toBeCloseTo(1.1);
  });

  it("scales heights with the body's height", () => {
    const tall = { ...DEFAULT_BODY, height: DEFAULT_BODY.height * 1.1 };
    expect(fitPoint(0, 1, tall)[1]).toBeCloseTo(1.1);
  });

  it("widens clothes at the waist when the waist is wider", () => {
    const y = LANDMARKS.waist * DEFAULT_BODY.height;
    const wider = { ...DEFAULT_BODY, waist: 1.25 };
    expect(fitPoint(0.1, y, wider)[0]).toBeCloseTo(0.125);
    // ...but not at the bust, which didn't change.
    const bustY = LANDMARKS.bust * DEFAULT_BODY.height;
    expect(fitPoint(0.1, bustY, wider)[0]).toBeCloseTo(0.1);
  });
});

describe("sleeves", () => {
  it("follow the arm, not the waist, outside the body's outline", () => {
    const narrowWaist = { ...DEFAULT_BODY, waist: 0.8 };
    const y = LANDMARKS.waist * DEFAULT_BODY.height;
    // A sleeve point well outside the waist: the arms didn't move, so neither should it.
    expect(fitPoint(0.25, y, narrowWaist)[0]).toBeCloseTo(0.25);
    // A point on the waist itself still narrows with the waist.
    expect(fitPoint(0.1, y, narrowWaist)[0]).toBeCloseTo(0.08);
  });
});
