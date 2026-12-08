import { describe, expect, it } from "vitest";
import { DEFAULT_BODY } from "@/lib/body/shape";
import { INITIAL_OUTFIT, type OutfitState, outfitReducer, tuckCutY } from "./outfit";

function addAll(...garmentIds: string[]): OutfitState {
  return garmentIds.reduce(
    (state, garmentId) => outfitReducer(state, { type: "add", garmentId, uid: garmentId }),
    INITIAL_OUTFIT,
  );
}

const order = (state: OutfitState) => state.layers.map((item) => item.garmentId);

describe("adding clothes", () => {
  it("stacks items by category whatever order they are added in", () => {
    const state = addAll("jacket", "tshirt", "trainers", "jeans");
    expect(order(state)).toEqual(["trainers", "jeans", "tshirt", "jacket"]);
  });

  it("selects the item just added", () => {
    expect(addAll("jeans").selectedUid).toBe("jeans");
  });
});

describe("layer order", () => {
  it("brings an item forward and sends it back", () => {
    let state = addAll("jeans", "tshirt");
    state = outfitReducer(state, { type: "move", uid: "jeans", direction: "up" });
    expect(order(state)).toEqual(["tshirt", "jeans"]);
    state = outfitReducer(state, { type: "move", uid: "jeans", direction: "down" });
    expect(order(state)).toEqual(["jeans", "tshirt"]);
  });

  it("does nothing past the top or bottom of the stack", () => {
    const state = addAll("jeans", "tshirt");
    expect(order(outfitReducer(state, { type: "move", uid: "tshirt", direction: "up" }))).toEqual(["jeans", "tshirt"]);
    expect(order(outfitReducer(state, { type: "move", uid: "jeans", direction: "down" }))).toEqual(["jeans", "tshirt"]);
  });
});

describe("tucking", () => {
  it("cuts a tucked top at the waistband of the bottoms beneath it", () => {
    let state = addAll("jeans", "tshirt");
    expect(tuckCutY(state.layers, 1, DEFAULT_BODY)).toBeNull();
    state = outfitReducer(state, { type: "toggleTucked", uid: "tshirt" });
    expect(tuckCutY(state.layers, 1, DEFAULT_BODY)).toBeCloseTo(1.085);
  });

  it("follows the bottoms when they are moved", () => {
    let state = addAll("jeans", "tshirt");
    state = outfitReducer(state, { type: "toggleTucked", uid: "tshirt" });
    state = outfitReducer(state, { type: "transform", uid: "jeans", changes: { offsetY: -0.05 } });
    expect(tuckCutY(state.layers, 1, DEFAULT_BODY)).toBeCloseTo(1.035);
  });

  it("has nothing to tuck into when the bottoms are hidden or above the top", () => {
    let state = addAll("jeans", "tshirt");
    state = outfitReducer(state, { type: "toggleTucked", uid: "tshirt" });
    const hidden = outfitReducer(state, { type: "toggleHidden", uid: "jeans" });
    expect(tuckCutY(hidden.layers, 1, DEFAULT_BODY)).toBeNull();
    const swapped = outfitReducer(state, { type: "move", uid: "tshirt", direction: "down" });
    expect(tuckCutY(swapped.layers, 0, DEFAULT_BODY)).toBeNull();
  });
});
