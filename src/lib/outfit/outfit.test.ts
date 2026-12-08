import { describe, expect, it } from "vitest";
import { DEFAULT_BODY } from "@/lib/body/shape";
import type { Garment } from "@/lib/clothing/garments";
import { INITIAL_OUTFIT, type OutfitState, outfitReducer, tuckCutY } from "./outfit";

// Made-up items for the tests. Only their category and region matter here.
const ITEMS: Record<string, Garment> = {
  tshirt: { id: "tshirt", name: "T-shirt", category: "top", src: "", region: { x0: -0.3, x1: 0.3, y0: 0.828, y1: 1.458 } },
  jeans: { id: "jeans", name: "Jeans", category: "bottom", src: "", region: { x0: -0.2, x1: 0.2, y0: 0.05, y1: 1.085 } },
  jacket: { id: "jacket", name: "Jacket", category: "outerwear", src: "", region: { x0: -0.32, x1: 0.32, y0: 0.75, y1: 1.48 } },
  trainers: { id: "trainers", name: "Trainers", category: "shoes", src: "", region: { x0: -0.17, x1: 0.17, y0: 0, y1: 0.115 } },
};

function addAll(...ids: string[]): OutfitState {
  return ids.reduce(
    (state, id) => outfitReducer(state, { type: "add", garment: ITEMS[id], uid: id }),
    INITIAL_OUTFIT,
  );
}

const order = (state: OutfitState) => state.layers.map((item) => item.garment.id);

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
